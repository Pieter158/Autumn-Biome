import os
import sys
import json
import copy
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from threading import Lock
import threading

# Global logging control
VERBOSE_LOGGING = os.getenv("INJECTOR_VERBOSE", "false").lower() == "true"

def log_verbose(message):
    """Print message only if verbose logging is enabled."""
    if VERBOSE_LOGGING:
        print(message)

# Thread-safe file operation locks
file_locks = {}
file_locks_mutex = Lock()

def get_file_lock(file_path):
    """Get or create a lock for a specific file path to ensure thread-safe operations."""
    with file_locks_mutex:
        if file_path not in file_locks:
            file_locks[file_path] = Lock()
        return file_locks[file_path]

def load_json_with_comments(file_path):
    """Load a JSON file, stripping out JavaScript-style comments."""
    with open(file_path, "r") as f:
        content = f.read()
    
    # Strip // comments
    content = re.sub(r'//.*$', '', content, flags=re.MULTILINE)
    # Strip /* */ comments
    content = re.sub(r'/\*.*?\*/', '', content, flags=re.DOTALL)
    
    try:
        return json.loads(content)
    except json.JSONDecodeError as e:
        print(f"[ERROR] Error parsing JSON in {file_path}: {e}")
        raise

def replace_keys_in_file(file_path, injections):
    """Replace multiple keys in the specified file with their respective injections."""
    # Use file-specific lock for thread safety
    file_lock = get_file_lock(file_path)
    
    with file_lock:
        if not os.path.exists(file_path):
            log_verbose(f"File not found: {file_path}")
            return False

        try:
            # Use the special loader that handles comments
            content = load_json_with_comments(file_path)
        except json.JSONDecodeError:
            print(f"[ERROR] Invalid JSON in file: {file_path}")
            return False
        except Exception as e:
            print(f"[ERROR] Error reading file {file_path}: {e}")
            return False

        # Process each key-injection pair
        changes_made = False
        
        # First, identify which tags are actually present in the file content
        tag_injections = [(key, injection) for key, injection in injections if key.startswith("tag:injector:")]
        non_tag_injections = [(key, injection) for key, injection in injections if not key.startswith("tag:injector:")]
        
        # Quick check if file contains any tag references before processing
        file_content_str = json.dumps(content)
        relevant_tag_injections = []
        
        for key, injection in tag_injections:  # Fixed: use tag_injections instead of relevant_tag_injections
            if key in file_content_str:
                relevant_tag_injections.append((key, injection))
                log_verbose(f"Found tag to process: {key} in {file_path}")
        
        # Process relevant tag injections
        for key, injection in relevant_tag_injections:
            log_verbose(f"Processing tag injection for: {key}")
            
            # Function to replace tags directly with injection content
            def process_object(obj):
                nonlocal changes_made
                
                if isinstance(obj, dict):
                    # Check if the current dict has the tag
                    if key in obj:
                        # Remove the tag and directly insert all injection content
                        obj.pop(key)
                        # Add all injection properties at the same level
                        obj.update(copy.deepcopy(injection))
                        changes_made = True
                    
                    # Process all values in the dict
                    for k in list(obj.keys()):
                        process_object(obj[k])
                        
                elif isinstance(obj, list):
                    for i in range(len(obj)):
                        process_object(obj[i])
            
            # Start processing from the root
            process_object(content)
        
        # Process non-tag injections
        for key, injection in non_tag_injections:
            # Standard key replacement logic for non-tag keys
            def replace_key(obj):
                nonlocal changes_made
                if isinstance(obj, dict):
                    for k, v in list(obj.items()):
                        if isinstance(v, list):
                            # Handle arrays - need to use while loop for modifying during iteration
                            i = 0
                            while i < len(v):
                                if v[i] == key:
                                    # Handle array injections
                                    if isinstance(injection, list):
                                        # Replace the key with all elements from the injection array
                                        v.pop(i)
                                        for j, item in enumerate(copy.deepcopy(injection)):
                                            v.insert(i + j, item)
                                        changes_made = True
                                        i += len(injection)  # Skip past the newly inserted items
                                    else:
                                        # Replace with a single item
                                        v[i] = copy.deepcopy(injection)
                                        changes_made = True
                                        i += 1
                                else:
                                    # Continue recursively searching
                                    replaced = replace_key(v[i])
                                    # Update the item if it was changed (handles deep array elements)
                                    if replaced is not v[i]:  # Check if the reference changed
                                        v[i] = replaced
                                    i += 1
                        elif k == key:
                            # Direct key replacement
                            obj[k] = copy.deepcopy(injection)
                            changes_made = True
                        else:
                            # Continue recursively searching
                            obj[k] = replace_key(v)
                elif isinstance(obj, list):
                    # Process each item in the list recursively
                    return [replace_key(item) for item in obj]
                elif obj == key:
                    # Direct value replacement (rare case)
                    changes_made = True
                    return copy.deepcopy(injection)
                return obj

            content = replace_key(content)

        # Save the updated JSON file if changes were made
        if changes_made:
            with open(file_path, "w") as f:
                json.dump(content, f, indent=4)
            return True
        
        return False

def process_file_batch(file_paths, injections, processed_files):
    """Process a batch of files with the given injections."""
    modified_files = []
    
    for file_path in file_paths:
        if file_path not in processed_files:
            try:
                if replace_keys_in_file(file_path, injections):
                    modified_files.append(file_path)
                    processed_files.add(file_path)
                    log_verbose(f"Modified: {os.path.basename(file_path)}")
            except Exception as e:
                print(f"[ERROR] Error processing {file_path}: {e}")
    
    return modified_files

def collect_target_files(files, bp_dir, rp_dir):
    """Collect all target files from the configuration."""
    target_files = []
    
    for file_path in files:
        # Determine the correct pipeline directory (BP or RP)
        if file_path.startswith("BP/"):
            absolute_path = os.path.join(bp_dir, file_path[3:])  # Remove "BP/" prefix
        elif file_path.startswith("RP/"):
            absolute_path = os.path.join(rp_dir, file_path[3:])  # Remove "RP/" prefix
        else:
            print(f"[ERROR] Invalid file path prefix: {file_path}")
            continue

        if os.path.isdir(absolute_path):
            # Collect all JSON files in the directory
            for root, dirs, files_in_dir in os.walk(absolute_path):
                for file_name in files_in_dir:
                    if file_name.endswith(".json"):
                        full_path = os.path.join(root, file_name)
                        target_files.append(full_path)
        elif absolute_path.endswith(".json"):
            # Add single JSON file
            target_files.append(absolute_path)
        else:
            # If the path doesn't exist or is not a JSON file, log a warning
            if not os.path.exists(absolute_path):
                log_verbose(f"Path does not exist: {absolute_path}")
            else:
                log_verbose(f"Path is not a valid JSON file or folder: {absolute_path}")
    
    return target_files

def process_injector_file(config_path, bp_dir, rp_dir, processed_files=None, max_workers=None):
    """Process a single injector configuration file with multithreading."""
    if processed_files is None:
        processed_files = set()
    
    try:
        # Use the special loader that handles comments
        config = load_json_with_comments(config_path)
    except Exception as e:
        print(f"[ERROR] Error loading injector config {config_path}: {e}")
        return []

    files = config.get("files", [])
    
    # Handle both the new format (array of injections) and the old format (single injection)
    injections = []
    if "injections" in config:
        # New format with multiple injections
        for injection_item in config["injections"]:
            key = injection_item.get("key", "")
            injection_data = injection_item.get("injection", {})
            if key and injection_data:
                injections.append((key, injection_data))
    elif "key" in config and "injection" in config:
        # Old format with a single injection
        key = config.get("key", "")
        injection_data = config.get("injection", {})
        if key and injection_data:
            injections.append((key, injection_data))
    
    if not injections:
        log_verbose(f"No valid injections found in: {config_path}")
        return []

    # Collect all target files
    target_files = collect_target_files(files, bp_dir, rp_dir)
    
    if not target_files:
        log_verbose(f"No target files found for: {config_path}")
        return []

    log_verbose(f"Processing {len(target_files)} files from {os.path.basename(config_path)}")

    # Keep track of files that were modified in this run
    modified_files = []

    # Use multithreading to process files in batches
    if max_workers is None:
        max_workers = min(32, len(target_files) + 4)
    
    # Create batches of files for processing
    batch_size = max(1, len(target_files) // max_workers)
    file_batches = [target_files[i:i + batch_size] for i in range(0, len(target_files), batch_size)]
    
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        # Submit all batch processing tasks
        future_to_batch = {
            executor.submit(process_file_batch, batch, injections, processed_files): batch
            for batch in file_batches
        }
        
        # Collect results as they complete
        for future in as_completed(future_to_batch):
            batch = future_to_batch[future]
            try:
                batch_modified_files = future.result()
                modified_files.extend(batch_modified_files)
            except Exception as e:
                print(f"[ERROR] Error processing batch: {e}")
    
    return modified_files

def process_template_files_threaded(injector_files, template_dir, processed_files, max_workers=None):
    """Process template files using multithreading."""
    template_files = []
    
    # Collect all template files
    for root, dirs, files in os.walk(template_dir):
        for file_name in files:
            if file_name.endswith(".json"):
                template_file_path = os.path.join(root, file_name)
                if template_file_path not in processed_files:
                    template_files.append(template_file_path)
    
    if not template_files:
        return
    
    log_verbose(f"Processing {len(template_files)} template files")
    
    if max_workers is None:
        max_workers = min(16, len(template_files) + 2)
    
    def process_template_with_injectors(template_file):
        """Process a single template file with all injector configurations."""
        modified = False
        
        for config_path in injector_files:
            try:
                # Create a temporary processed files set for this template
                temp_processed = {template_file}
                # We don't need BP/RP dirs for template processing, just pass empty strings
                if process_injector_file(config_path, "", "", temp_processed, 1):  # Use single thread for template processing
                    modified = True
            except Exception as e:
                print(f"[ERROR] Error processing template {os.path.basename(template_file)} with {os.path.basename(config_path)}: {e}")
        
        if modified:
            processed_files.add(template_file)
            log_verbose(f"Processed template: {os.path.basename(template_file)}")
    
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        # Submit all template processing tasks
        futures = [executor.submit(process_template_with_injectors, template_file) for template_file in template_files]
        
        # Wait for all to complete
        for future in as_completed(futures):
            try:
                future.result()
            except Exception as e:
                print(f"[ERROR] Error in template processing: {e}")

def process_all_injector_files(injector_dir, bp_dir, rp_dir, max_workers=None):
    """Process all JSON files in the injector directory using multithreading."""
    # Keep track of all files that have been processed
    processed_files = set()
    
    # First, collect all injector files
    injector_files = []
    for file_name in os.listdir(injector_dir):
        if file_name.endswith(".json"):
            injector_files.append(os.path.join(injector_dir, file_name))
    
    if not injector_files:
        print("No injector files found to process.")
        return
    
    print(f"Processing {len(injector_files)} injector files...")
    
    error_count = 0
    processed_count = 0
    
    # Use ThreadPoolExecutor for parallel processing of injector files
    if max_workers is None:
        max_workers = min(16, len(injector_files) + 2)
    
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        # Submit all injector file processing tasks
        future_to_file = {
            executor.submit(process_injector_file, config_path, bp_dir, rp_dir, processed_files, 4): config_path
            for config_path in injector_files
        }
        
        # Process completed tasks as they finish
        all_modified_files = []
        for future in as_completed(future_to_file):
            config_path = future_to_file[future]
            try:
                modified_files = future.result()
                all_modified_files.extend(modified_files)
                processed_count += 1
            except Exception as e:
                print(f"[ERROR] Error processing {os.path.basename(config_path)}: {e}")
                error_count += 1
        
        # If any files were modified, we might need a second pass
        if all_modified_files:
            log_verbose(f"{len(all_modified_files)} files were modified, running second pass...")
            
            # Second pass - process all injector files again for cross-dependencies
            second_pass_futures = {
                executor.submit(process_injector_file, config_path, bp_dir, rp_dir, processed_files, 2): config_path
                for config_path in injector_files
            }
            
            for future in as_completed(second_pass_futures):
                config_path = second_pass_futures[future]
                try:
                    future.result()
                except Exception as e:
                    print(f"[ERROR] Error in second pass for {os.path.basename(config_path)}: {e}")
    
    # Print summary
    if error_count > 0:
        print(f"Completed with {error_count} errors out of {len(injector_files)} files")
    else:
        print(f"Successfully processed all {processed_count} injector files!")
    
    # Process template files used by the loop_file filter
    try:
        # Get the path to the template files
        project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../"))
        template_dir = os.path.join(project_root, "data/loop_file/templates")
        
        if os.path.exists(template_dir):
            log_verbose(f"Processing template files in: {template_dir}")
            process_template_files_threaded(injector_files, template_dir, processed_files, max_workers)
        else:
            log_verbose(f"Template directory not found: {template_dir}")
    except Exception as e:
        print(f"[ERROR] Error processing template files: {e}")

if __name__ == "__main__":
    # Load settings from the Regolith pipeline
    try:
        project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../"))
        injector_dir = os.path.join(project_root, "data/injector")
        bp_dir = os.getenv("BP_PATH", os.path.join(os.getcwd(), "BP"))
        rp_dir = os.getenv("RP_PATH", os.path.join(os.getcwd(), "RP"))

        # Check if user wants to control thread count via environment variable
        max_workers = None
        if "INJECTOR_THREADS" in os.environ:
            try:
                max_workers = int(os.environ["INJECTOR_THREADS"])
                print(f"Using {max_workers} threads (from INJECTOR_THREADS)")
            except ValueError:
                print("Invalid INJECTOR_THREADS value, using default thread count")
        
        # Show verbose logging status
        if VERBOSE_LOGGING:
            print("Verbose logging enabled (INJECTOR_VERBOSE=true)")

        # Process all injector files in the directory with multithreading
        process_all_injector_files(injector_dir, bp_dir, rp_dir, max_workers)
        
    except Exception as e:
        print(f"[ERROR] Error: {e}")
        sys.exit(1)
