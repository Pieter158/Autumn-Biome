import os
import sys
import json
import re
from copy import deepcopy
from concurrent.futures import ThreadPoolExecutor, as_completed
from threading import Lock
import threading

# Global logging control
VERBOSE_LOGGING = os.getenv("LOOP_FILE_VERBOSE", "false").lower() == "true"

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

def replace_placeholders(obj, var):
    """
    Recursively replace placeholders in the object with the current variable.
    
    Supports:
    - Simple placeholders: ${variable_name}
    - Nested property access: ${object.property} or ${object.nested.property}
    - Array indexing: ${array[0]} or ${object.array[1]}
    - Combined access: ${object.nested.array[2]}
    - Full object replacement: If a string is exactly "${object}", it can be replaced with the entire object
    - Number conversion: Numbers are inserted without quotes
    """
    if isinstance(obj, str):
        # Check for direct object replacement first (${object} -> entire object)
        for key, value in var.items():
            if obj == f"${{{key}}}" and isinstance(value, (dict, list)):
                return value
                
        # Look for array indexing and nested property access: ${object.property[0]} or ${array[1]}
        pattern = r'\${([^{}]+)}'
        matches = re.findall(pattern, obj)
        
        for match in matches:
            try:
                # Parse the match to handle array indexing and dot notation
                current = var
                placeholder = f"${{{match}}}"
                
                # Split by dots first, then handle array indexing in each part
                parts = match.split('.')
                
                for part in parts:
                    # Check if this part has array indexing
                    if '[' in part and ']' in part:
                        # Extract the property name and index
                        prop_match = re.match(r'([^[]+)\[(\d+)\]', part)
                        if prop_match:
                            prop_name = prop_match.group(1)
                            index = int(prop_match.group(2))
                            
                            # Navigate to the property
                            if isinstance(current, dict) and prop_name in current:
                                current = current[prop_name]
                                # Then access the array index
                                if isinstance(current, list) and 0 <= index < len(current):
                                    current = current[index]
                                else:
                                    # Index out of bounds or not a list
                                    break
                            else:
                                # Property not found
                                break
                        else:
                            # Invalid array syntax
                            break
                    else:
                        # Regular property access
                        if isinstance(current, dict) and part in current:
                            current = current[part]
                        else:
                            # Property not found
                            break
                else:
                    # All parts successfully navigated, replace the placeholder
                    # Handle numeric values specially - if this is the only content in the string
                    if obj == placeholder and isinstance(current, (int, float)):
                        return current  # Return the number directly, not as a string
                    
                    # Handle arrays and objects - if this is the only content in the string
                    if obj == placeholder and isinstance(current, (list, dict)):
                        return current  # Return the array/object directly, not as a string
                    
                    # Otherwise replace within the string
                    obj = obj.replace(placeholder, str(current))
            except Exception as e:
                print(f"Error accessing property {match}: {e}")
        
        # Handle simple placeholders: ${variable} (fallback for compatibility)
        for key, value in var.items():
            placeholder = f"${{{key}}}"
            if isinstance(value, (str, bool)):
                obj = obj.replace(placeholder, str(value))
            elif isinstance(value, (int, float)):
                if obj == placeholder:
                    return value
                obj = obj.replace(placeholder, str(value))
            elif isinstance(value, (list, dict)):
                if obj == placeholder:
                    return value  # Return the array/object directly, not as a string
                obj = obj.replace(placeholder, str(value))
        
        return obj
    elif isinstance(obj, dict):
        # Replace placeholders in dictionaries (both keys and values)
        result = {}
        for key, value in obj.items():
            # Replace placeholders in the key
            processed_key = replace_placeholders(key, var) if isinstance(key, str) else key
            # Replace placeholders in the value
            processed_value = replace_placeholders(value, var)
            result[processed_key] = processed_value
        return result
    elif isinstance(obj, list):
        # Replace placeholders in lists
        return [replace_placeholders(item, var) for item in obj]
    else:
        # Return primitive types and None as-is
        return obj

def strip_json_comments(json_str):
    """Strip comments from a JSON string before parsing."""
    # Pattern to match both // and /* */ style comments
    pattern = r'//.*?$|/\*.*?\*/|\'(?:\\.|[^\\\'])*\'|"(?:\\.|[^\\"])*"'
    
    def _replacer(match):
        s = match.group(0)
        if s.startswith('/'):
            # If it's a comment, replace with empty string
            return ""
        # Otherwise return the string as is (preserve strings)
        return s
    
    # Process line by line to handle // comments properly
    result = []
    for line in json_str.splitlines():
        # Apply regex substitution to each line
        processed_line = re.sub(pattern, _replacer, line, flags=re.MULTILINE)
        result.append(processed_line)
    
    return '\n'.join(result)

def load_existing_file(file_path):
    """Load existing content from a file, as text or JSON depending on the file type."""
    if not os.path.exists(file_path):
        return {} if not is_js_ts_file(file_path) else ""
        
    with open(file_path, "r") as f:
        content = f.read()
        if is_js_ts_file(file_path):
            return content
        else:
            # Process as JSON
            try:
                # Strip comments before parsing
                clean_content = strip_json_comments(content)
                return json.loads(clean_content)
            except json.JSONDecodeError as e:
                print(f"Warning: Failed to parse JSON in {file_path}. Error: {e}. Overwriting file.")
                return {}

def is_js_ts_file(file_path):
    """Check if the file is a JavaScript or TypeScript file."""
    return file_path.endswith(('.js', '.ts', '.jsx', '.tsx'))

def replace_placeholders_in_js_ts(content, var):
    """
    Replace placeholders in JavaScript/TypeScript content with proper type handling.
    Now supports array indexing like ${lure_messages[0]} and array injection
    """
    # Step 1: Handle backtick-wrapped placeholders - NEW FUNCTIONALITY
    backtick_placeholder_pattern = r'`\$\{([^{}]+)\}`'
    
    def backtick_placeholder_replacer(match):
        placeholder = match.group(1)
        value = extract_placeholder_value(placeholder, var)
        
        if isinstance(value, list):
            # Format as JavaScript array without backticks
            formatted_items = [f'"{item}"' if isinstance(item, str) else str(item) for item in value]
            return '[' + ', '.join(formatted_items) + ']'
        elif isinstance(value, str):
            # Return string without backticks
            return f'"{value}"'
        elif isinstance(value, bool):
            # Return JavaScript boolean format (lowercase)
            return str(value).lower()
        elif isinstance(value, (int, float)):
            # Return primitive values as-is
            return str(value)
        else:
            # Keep original if not found or unknown type
            return match.group(0)
    
    # Apply backtick placeholder replacements first
    content = re.sub(backtick_placeholder_pattern, backtick_placeholder_replacer, content)
    
    # Step 2: Handle array placeholders - EXISTING FUNCTIONALITY
    array_placeholder_pattern = r'/\*\s*from\s+the\s+loop_file\s+system\s*\*/\s*'
    
    def array_placeholder_replacer(match):
        # Look for the nearest array placeholder before this comment
        # Search backwards for array assignment patterns
        before_match = content[:match.start()]
        
        # Look for patterns like: const includeBiomes = [ or includeBiomes = [
        include_match = re.search(r'(?:const\s+)?includeBiomes\s*=\s*\[\s*$', before_match, re.MULTILINE)
        exclude_match = re.search(r'(?:const\s+)?excludeBiomes\s*=\s*\[\s*$', before_match, re.MULTILINE)
        
        if include_match and include_match.end() > (exclude_match.end() if exclude_match else -1):
            # This is an include array
            if 'biome' in var and 'include' in var['biome']:
                include_array = var['biome']['include']
                formatted_items = [f'"{item}"' for item in include_array]
                return '\n      ' + ',\n      '.join(formatted_items) + '\n    '
        elif exclude_match:
            # This is an exclude array
            if 'biome' in var and 'exclude' in var['biome']:
                exclude_array = var['biome']['exclude']
                formatted_items = [f'"{item}"' for item in exclude_array]
                return '\n      ' + ',\n      '.join(formatted_items) + '\n    '
        
        # Fallback - remove the comment
        return ''
    
    # Apply array placeholder replacements
    content = re.sub(array_placeholder_pattern, array_placeholder_replacer, content)
    
    # Step 3: Handle direct array injection with ${biome.include} syntax
    array_injection_pattern = r'\$\{([^{}]+)\}'
    
    def direct_array_replacer(match):
        placeholder = match.group(1)
        value = extract_placeholder_value(placeholder, var)
        
        if isinstance(value, list):
            # Format as JavaScript array
            formatted_items = [f'"{item}"' if isinstance(item, str) else str(item) for item in value]
            return '[' + ', '.join(formatted_items) + ']'
        
        return match.group(0)  # Keep original if not an array
    
    # Apply direct array injection
    content = re.sub(array_injection_pattern, direct_array_replacer, content)
    
    # Step 3: Special case for quoted numeric properties like: count: "${trigger.quantity}"
    quoted_number_pattern = r'(["\']?\w+["\']?\s*:)\s*["\'](\${([^{}]+)})["\']'
    
    def quoted_number_replacer(match):
        prop_name = match.group(1)      # "count:"
        full_placeholder = match.group(2) # ${trigger.quantity}
        placeholder = match.group(3)     # trigger.quantity
        
        # Extract the value with array indexing and dot notation support
        value = extract_placeholder_value(placeholder, var)
        if value is None:
            return match.group(0)  # Not found, keep original
        
        # Format the value - NUMERIC VALUES WITHOUT QUOTES
        if isinstance(value, (int, float)):
            return f'{prop_name} {value}'  # Raw number
        elif isinstance(value, str) and value.isdigit():
            return f'{prop_name} {value}'  # Convert string numbers to real numbers
        else:
            # Keep it quoted for non-numeric values
            return f'{prop_name} "{value}"'
    
    # Apply quoted numeric property replacements first
    content = re.sub(quoted_number_pattern, quoted_number_replacer, content)
    
    # Step 4: Handle string-in-string replacements (id: "sb:${id}_quest")
    string_in_string_pattern = r'(["\'])((?:(?!\1).)*?)\${([^{}]+)}((?:(?!\1).)*?)\1'
    
    def string_in_string_replacer(match):
        quote = match.group(1)       # The quotation mark (" or ')
        prefix = match.group(2)      # Text before placeholder
        placeholder = match.group(3) # The variable name
        suffix = match.group(4)      # Text after placeholder
        
        # Get the variable value using the new extraction function
        value = extract_placeholder_value(placeholder, var)
        if value is None:
            return match.group(0)  # Not found, keep original
        
        # Simply insert the value as a string, we're already inside quotes
        return f'{quote}{prefix}{value}{suffix}{quote}'
    
    # Apply string-in-string replacements
    content = re.sub(string_in_string_pattern, string_in_string_replacer, content, flags=re.DOTALL)
    
    # Step 5: Handle normal placeholders like count: ${count}
    regular_pattern = r'(["\']?\w+["\']?\s*:)\s*\${([^{}]+)}'
    
    def regular_replacer(match):
        prop_name = match.group(1)   # "count:"
        placeholder = match.group(2) # trigger.quantity or lure_messages[0]
        
        # Extract the value with array indexing and dot notation support
        value = extract_placeholder_value(placeholder, var)
        if value is None:
            return match.group(0)  # Not found, keep original
        
        # Format based on type
        if isinstance(value, (int, float)):
            return f'{prop_name} {value}'
        elif isinstance(value, str) and value.isdigit():
            return f'{prop_name} {value}'
        elif isinstance(value, bool):
            # Use JavaScript boolean format (lowercase)
            return f'{prop_name} {str(value).lower()}'
        elif isinstance(value, str):
            # Escape quotes in string values
            value = value.replace('"', '\\"')
            return f'{prop_name} "{value}"'
        else:
            return f'{prop_name} {value}'
    
    # Apply normal replacements
    content = re.sub(regular_pattern, regular_replacer, content)
    
    # Step 6: Handle any remaining standalone placeholders (not in properties)
    standalone_pattern = r'\${([^{}]+)}'
    
    def standalone_replacer(match):
        placeholder = match.group(1)
        
        # Get the value using the new extraction function
        value = extract_placeholder_value(placeholder, var)
        if value is None:
            return match.group(0)  # Not found, keep original
        
        # Return appropriate string form
        if isinstance(value, bool):
            # Use JavaScript boolean format (lowercase)
            return str(value).lower()
        elif isinstance(value, (int, float)):
            return str(value)
        else:
            return str(value)
    
    # Apply standalone replacements
    content = re.sub(standalone_pattern, standalone_replacer, content)
    
    return content

def extract_placeholder_value(placeholder, var):
    """
    Extract value from a placeholder string supporting:
    - Simple access: variable
    - Dot notation: object.property
    - Array indexing: array[0]
    - Combined: object.array[1] or object.nested.array[2]
    
    Returns the extracted value or None if not found.
    """
    try:
        current = var
        
        # Split by dots first, then handle array indexing in each part
        parts = placeholder.split('.')
        
        for part in parts:
            # Check if this part has array indexing
            if '[' in part and ']' in part:
                # Extract the property name and index
                prop_match = re.match(r'([^[]+)\[(\d+)\]', part)
                if prop_match:
                    prop_name = prop_match.group(1)
                    index = int(prop_match.group(2))
                    
                    # Navigate to the property
                    if isinstance(current, dict) and prop_name in current:
                        current = current[prop_name]
                        # Then access the array index
                        if isinstance(current, list) and 0 <= index < len(current):
                            current = current[index]
                        else:
                            # Index out of bounds or not a list
                            return None
                    else:
                        # Property not found
                        return None
                else:
                    # Invalid array syntax
                    return None
            else:
                # Regular property access
                if isinstance(current, dict) and part in current:
                    current = current[part]
                else:
                    # Property not found
                    return None
        
        return current
    except Exception as e:
        print(f"Error extracting placeholder value for {placeholder}: {e}")
        return None

def strip_ts_nocheck_comments(content):
    """Strip //@ts-nocheck comments from JS/TS content."""
    # Remove //@ts-nocheck comments at the beginning of lines
    content = re.sub(r'^\s*//@ts-nocheck\s*$', '', content, flags=re.MULTILINE)
    # Remove inline //@ts-nocheck comments
    content = re.sub(r'\s*//@ts-nocheck\s*', '', content)
    # Clean up extra blank lines that might result
    content = re.sub(r'\n\s*\n\s*\n', '\n\n', content)
    return content

def is_js_ts_array_content(content):
    """Check if the content represents an array element (object, array, or primitive)."""
    content = content.strip()
    # Check if it's an object
    if content.startswith('{') and content.endswith('}'):
        return True
    # Check if it's an array
    if content.startswith('[') and content.endswith(']'):
        return True
    # Check if it's a function call or constructor (common in JS/TS)
    if re.match(r'^new\s+\w+\s*\(', content) or re.match(r'^\w+\s*\(', content):
        return True
    # Check for other expressions that might be array elements
    if content.endswith(')') or content.endswith('}') or content.endswith(']'):
        return True
    return False

def is_semicolon_terminated_statement(content):
    """Check if the content is a semicolon-terminated statement that doesn't need commas."""
    content = content.strip()
    return content.endswith(';')

def needs_comma_separation(existing_content, new_content, location):
    """Determine if a comma is needed between existing and new content."""
    if not existing_content.strip() or not new_content.strip():
        return False
    
    # If new content ends with semicolon, it's a statement and doesn't need comma separation
    if is_semicolon_terminated_statement(new_content):
        return False
    
    # If we're inserting after a pattern, check the context
    if isinstance(location, dict) and "after" in location:
        # Look for array-like structures or multiple statements
        existing_stripped = existing_content.strip()
        new_stripped = new_content.strip()
        
        # Check if both are array-like elements
        if is_js_ts_array_content(existing_stripped) and is_js_ts_array_content(new_stripped):
            return True
        
        # Check if we're in an array context by looking for brackets
        if '[' in existing_content and ']' in existing_content:
            return True
    
    return False

def apply_js_ts_content(existing_content, new_content, location, file_path):
    """Apply new content to existing content based on location specification."""
    # Strip //@ts-nocheck comments from new content
    new_content = strip_ts_nocheck_comments(new_content)
    
    # Handle location-based insertion if specified
    if location:
        # Location can specify:
        # - "append": Add to the end (default)
        # - "prepend": Add to the beginning
        # - "after": Insert after a specific string/regex match
        # - "before": Insert before a specific string/regex match
        # - "replace": Replace a specific string/regex match
        
        if isinstance(location, dict):
            if "after" in location:
                # Insert after pattern
                pattern = location["after"]
                import re
                match = re.search(pattern, existing_content)
                if match:
                    insert_pos = match.end()
                    
                    # Check if we need a comma between elements
                    context_after_match = existing_content[insert_pos:insert_pos+50].strip()
                    context_before_match = existing_content[max(0, insert_pos-50):insert_pos].strip()
                    
                    needs_comma = False
                    needs_newline = True
                    
                    # Don't add comma if new content is semicolon-terminated
                    if not is_semicolon_terminated_statement(new_content):
                        # Determine if we're in an array-like context
                        if context_after_match or (context_before_match and is_js_ts_array_content(new_content)):
                            # Check if there's already content after the insertion point
                            remaining_content = existing_content[insert_pos:].strip()
                            if remaining_content and not remaining_content.startswith(',') and not remaining_content.startswith(']') and not remaining_content.startswith('}'):
                                if is_js_ts_array_content(new_content):
                                    needs_comma = True
                    
                    # Build the insertion string
                    insertion = ""
                    if needs_newline and not existing_content[insert_pos-1:insert_pos] == '\n':
                        insertion += "\n"
                    
                    insertion += new_content
                    
                    if needs_comma:
                        insertion += ","
                    
                    if needs_newline:
                        insertion += "\n"
                    
                    existing_content = existing_content[:insert_pos] + insertion + existing_content[insert_pos:]
                else:
                    log_verbose(f"Pattern '{pattern}' not found in {file_path}, appending to end.")
                    existing_content += "\n" + new_content
                    
            elif "before" in location:
                # Insert before pattern
                pattern = location["before"]
                import re
                match = re.search(pattern, existing_content)
                if match:
                    insert_pos = match.start()
                    # Add a newline after the content if needed
                    if not new_content.endswith('\n'):
                        new_content += "\n"
                    existing_content = existing_content[:insert_pos] + new_content + existing_content[insert_pos:]
                else:
                    log_verbose(f"Pattern '{pattern}' not found in {file_path}, appending to end.")
                    existing_content += "\n" + new_content
                    
            elif "replace" in location:
                # Replace pattern
                pattern = location["replace"]
                import re
                existing_content = re.sub(pattern, new_content, existing_content)
                
            elif "prepend" in location and location["prepend"]:
                # Add to beginning
                if not new_content.endswith('\n'):
                    new_content += "\n"
                existing_content = new_content + existing_content
                
            else:
                # Default to append
                if needs_comma_separation(existing_content, new_content, location):
                    existing_content += ",\n" + new_content
                else:
                    existing_content += "\n" + new_content
        else:
            # If location is a string, treat it as "after" pattern
            import re
            match = re.search(location, existing_content)
            if match:
                insert_pos = match.end()
                
                # Check for comma necessity - don't add comma for semicolon-terminated statements
                insertion = "\n" + new_content
                if not is_semicolon_terminated_statement(new_content) and needs_comma_separation(existing_content[:insert_pos], new_content, {"after": location}):
                    insertion = ",\n" + new_content
                elif not existing_content[insert_pos-1:insert_pos] == '\n':
                    insertion = "\n" + new_content
                
                existing_content = existing_content[:insert_pos] + insertion + existing_content[insert_pos:]
            else:
                log_verbose(f"Pattern '{location}' not found in {file_path}, appending to end.")
                existing_content += "\n" + new_content
    else:
        # Default: append to the end
        if existing_content and not existing_content.endswith("\n"):
            existing_content += "\n"
        existing_content += new_content
    
    # Final cleanup: strip //@ts-nocheck comments from the entire content
    existing_content = strip_ts_nocheck_comments(existing_content)
    
    return existing_content

def append_to_existing_js_ts_file(file_path, new_content, var, location=None):
    """Append or insert content to a JavaScript or TypeScript file."""
    # Use file-specific lock for thread safety
    file_lock = get_file_lock(file_path)
    
    with file_lock:
        # Load existing content
        existing_content = load_existing_file(file_path) if os.path.exists(file_path) else ""
        
        # Replace placeholders in the new content using JS/TS-specific function
        new_content = replace_placeholders_in_js_ts(new_content, var)
        
        # Handle location-based insertion if specified
        if location:
            # Replace placeholders in location
            location = replace_placeholders(location, var)
            
            # Location can specify:
            # - "append": Add to the end (default)
            # - "prepend": Add to the beginning
            # - "after": Insert after a specific string/regex match
            # - "before": Insert before a specific string/regex match
            # - "replace": Replace a specific string/regex match
            
            if isinstance(location, dict):
                if "after" in location:
                    # Insert after pattern
                    pattern = location["after"]
                    import re
                    match = re.search(pattern, existing_content)
                    if match:
                        insert_pos = match.end()
                        
                        # Check if we need a comma between elements
                        context_after_match = existing_content[insert_pos:insert_pos+50].strip()
                        context_before_match = existing_content[max(0, insert_pos-50):insert_pos].strip()
                        
                        needs_comma = False
                        needs_newline = True
                        
                        # Don't add comma if new content is semicolon-terminated
                        if not is_semicolon_terminated_statement(new_content):
                            # Determine if we're in an array-like context
                            if context_after_match or (context_before_match and is_js_ts_array_content(new_content)):
                                # Check if there's already content after the insertion point
                                remaining_content = existing_content[insert_pos:].strip()
                                if remaining_content and not remaining_content.startswith(',') and not remaining_content.startswith(']') and not remaining_content.startswith('}'):
                                    if is_js_ts_array_content(new_content):
                                        needs_comma = True
                        
                        # Build the insertion string
                        insertion = ""
                        if needs_newline and not existing_content[insert_pos-1:insert_pos] == '\n':
                            insertion += "\n"
                        
                        insertion += new_content
                        
                        if needs_comma:
                            insertion += ","
                        
                        if needs_newline:
                            insertion += "\n"
                        
                        existing_content = existing_content[:insert_pos] + insertion + existing_content[insert_pos:]
                    else:
                        log_verbose(f"Pattern '{pattern}' not found in {file_path}, appending to end.")
                        existing_content += "\n" + new_content
                        
                elif "before" in location:
                    # Insert before pattern
                    pattern = location["before"]
                    import re
                    match = re.search(pattern, existing_content)
                    if match:
                        insert_pos = match.start()
                        # Add a newline after the content if needed
                        if not new_content.endswith('\n'):
                            new_content += "\n"
                        existing_content = existing_content[:insert_pos] + new_content + existing_content[insert_pos:]
                    else:
                        log_verbose(f"Pattern '{pattern}' not found in {file_path}, appending to end.")
                        existing_content += "\n" + new_content
                        
                elif "replace" in location:
                    # Replace pattern
                    pattern = location["replace"]
                    import re
                    existing_content = re.sub(pattern, new_content, existing_content)
                    
                elif "prepend" in location and location["prepend"]:
                    # Add to beginning
                    if not new_content.endswith('\n'):
                        new_content += "\n"
                    existing_content = new_content + existing_content
                    
                else:
                    # Default to append
                    if needs_comma_separation(existing_content, new_content, location):
                        existing_content += ",\n" + new_content
                    else:
                        existing_content += "\n" + new_content
            else:
                # If location is a string, treat it as "after" pattern
                import re
                match = re.search(location, existing_content)
                if match:
                    insert_pos = match.end()
                    
                    # Check for comma necessity - don't add comma for semicolon-terminated statements
                    insertion = "\n" + new_content
                    if not is_semicolon_terminated_statement(new_content) and needs_comma_separation(existing_content[:insert_pos], new_content, {"after": location}):
                        insertion = ",\n" + new_content
                    elif not existing_content[insert_pos-1:insert_pos] == '\n':
                        insertion = "\n" + new_content
                    
                    existing_content = existing_content[:insert_pos] + insertion + existing_content[insert_pos:]
                else:
                    log_verbose(f"Pattern '{location}' not found in {file_path}, appending to end.")
                    existing_content += "\n" + new_content
        else:
            # Default: append to the end
            if existing_content and not existing_content.endswith("\n"):
                existing_content += "\n"
            existing_content += new_content
        
        # Write the updated content back to the file
        with open(file_path, "w") as f:
            f.write(existing_content)

def load_existing_json(file_path):
    """Load existing JSON content from a file, or return an empty dictionary if the file doesn't exist."""
    if os.path.exists(file_path):
        with open(file_path, "r") as f:
            try:
                content = f.read()
                # Strip comments before parsing
                clean_content = strip_json_comments(content)
                return json.loads(clean_content)
            except json.JSONDecodeError as e:
                print(f"Warning: Failed to parse JSON in {file_path}. Error: {e}. Overwriting file.")
    return {}

def append_or_create_file(output_file_path, new_content):
    """Append new content to an existing JSON file or create a new file."""
    # Use file-specific lock for thread safety
    file_lock = get_file_lock(output_file_path)
    
    with file_lock:
        # For non-JSON files (like JS/TS), write directly
        if is_js_ts_file(output_file_path):
            with open(output_file_path, "w") as f:
                f.write(new_content)
            return
        
        # For JSON files, use existing logic
        existing_content = load_existing_json(output_file_path)

        # Merge the new content into the existing content
        if isinstance(existing_content, dict) and isinstance(new_content, dict):
            for key, value in new_content.items():
                if key in existing_content and isinstance(existing_content[key], dict) and isinstance(value, dict):
                    existing_content[key].update(value)
                else:
                    existing_content[key] = value
        else:
            print(f"Error: Cannot merge non-dict content into {output_file_path}. Overwriting file.")
            existing_content = new_content

        # Write the updated content back to the file
        with open(output_file_path, "w") as f:
            json.dump(existing_content, f, indent=4)

def inject_at_location(target, location_path, content):
    """
    Inject content into a specific location within a nested structure.
    
    Args:
        target: The target object to modify (dict or list)
        location_path: Dictionary or list defining the nested path to inject
        content: Content to inject at the specified location
    
    Returns:
        Modified target object
    """
    # Handle empty location path - base case
    if not location_path:
        return target
    
    # Handle dictionary-based location path
    if isinstance(location_path, dict):
        # First, find the deepest empty array in the location path
        # This is a more general approach than the hardcoded pattern
        deepest_empty_array_path = find_deepest_empty_array(location_path)
        
        if deepest_empty_array_path:
            # Navigate to the parent of the empty array
            current_target = target
            path_parts = deepest_empty_array_path.split('.')
            
            # Ensure the path exists, creating it if necessary
            for i, part in enumerate(path_parts[:-1]):
                if part not in current_target:
                    current_target[part] = {}
                current_target = current_target[part]
            
            # Get the last part which is our empty array key
            last_part = path_parts[-1]
            
            # Initialize as empty array if it doesn't exist
            if last_part not in current_target:
                current_target[last_part] = []
            
            # Make sure it's an array
            if not isinstance(current_target[last_part], list):
                current_target[last_part] = []
            
            # Append our content
            current_target[last_part].append(content)
            return target
        
        # If no empty arrays found, proceed with regular nested structure navigation
        # This ensures we're backward compatible
        replica_target = deepcopy(target)  # Create a replica to preserve original structure
        
        # First pass: Create the structure if it doesn't exist, using a clone
        current_replica = replica_target
        
        def create_structure_recursively(obj, current_target):
            """Create the nested structure recursively if it doesn't exist"""
            if isinstance(obj, dict):
                for key, value in obj.items():
                    if key not in current_target:
                        if isinstance(value, dict):
                            current_target[key] = {}
                        elif isinstance(value, list):
                            current_target[key] = []
                        else:
                            current_target[key] = value
                            continue
                    
                    # Recurse into nested structures
                    if isinstance(value, dict) or isinstance(value, list):
                        create_structure_recursively(value, current_target[key])
            
            elif isinstance(obj, list):
                # Ensure the target list has enough elements
                while len(current_target) < len(obj):
                    current_target.append({} if isinstance(obj[len(current_target)], dict) else [])
                
                # Process each list item
                for i, item in enumerate(obj):
                    if isinstance(item, dict) or isinstance(item, list):
                        create_structure_recursively(item, current_target[i])
        
        # Create structure
        create_structure_recursively(location_path, replica_target)
        
        # Second pass: Find the deepest leaf in the location path
        deepest_leaf = [None, -1]  # [path, depth]
        
        def find_deepest_leaf(obj, path="", depth=0):
            if isinstance(obj, dict):
                if not obj:  # Empty dict is a leaf
                    if depth > deepest_leaf[1]:
                        deepest_leaf[0] = path
                        deepest_leaf[1] = depth
                    return
                
                for key, value in obj.items():
                    new_path = f"{path}.{key}" if path else key
                    find_deepest_leaf(value, new_path, depth + 1)
            
            elif isinstance(obj, list):
                if not obj:  # Empty list is a leaf
                    if depth > deepest_leaf[1]:
                        deepest_leaf[0] = path
                        deepest_leaf[1] = depth
                    return
                    
                for i, item in enumerate(obj):
                    new_path = f"{path}[{i}]"
                    find_deepest_leaf(item, new_path, depth + 1)
            
            else:  # Primitive value is a leaf
                if depth > deepest_leaf[1]:
                    deepest_leaf[0] = path
                    deepest_leaf[1] = depth
        
        find_deepest_leaf(location_path)
        deepest_path = deepest_leaf[0]
        
        if deepest_path:
            # Navigate to the deepest leaf
            current_target = target
            path_parts = deepest_path.split('.')
            
            for part in path_parts[:-1]:
                # Handle list indexing
                if '[' in part and ']' in part:
                    key = part.split('[')[0]
                    index = int(part.split('[')[1].split(']')[0])
                    
                    if key not in current_target:
                        current_target[key] = []
                    
                    while len(current_target[key]) <= index:
                        current_target[key].append({})
                    
                    current_target = current_target[key][index]
                else:
                    if part not in current_target:
                        current_target[part] = {}
                    current_target = current_target[part]
            
            # Handle the last part
            last_part = path_parts[-1]
            
            # Handle list indexing in the last part
            if '[' in last_part and ']' in last_part:
                key = last_part.split('[')[0]
                index = int(last_part.split('[')[1].split(']')[0])
                
                if key not in current_target:
                    current_target[key] = []
                
                while len(current_target[key]) <= index:
                    current_target[key].append({})
                
                # Replace or merge at the deepest point
                if isinstance(content, dict) and isinstance(current_target[key][index], dict):
                    current_target[key][index].update(content)
                else:
                    current_target[key][index] = content
            else:
                # Regular key
                if isinstance(content, dict) and last_part in current_target and isinstance(current_target[last_part], dict):
                    current_target[last_part].update(content)
                elif isinstance(content, list) and last_part in current_target and isinstance(current_target[last_part], list):
                    current_target[last_part].extend(content)
                else:
                    current_target[last_part] = content
        
        # For backward compatibility, also handle our previous pattern
        for key, value in location_path.items():
            if key not in target:
                if isinstance(value, dict):
                    target[key] = {}
                elif isinstance(value, list):
                    target[key] = []
                else:
                    target[key] = value
                    continue
            
            if isinstance(value, dict):
                target[key] = inject_at_location(target[key], value, content)
            elif isinstance(value, list):
                # Handle empty list as a special case to maintain compatibility
                if not value:
                    if not isinstance(target[key], list):
                        target[key] = []
                    target[key].append(content)
                else:
                    target[key] = inject_at_location(target[key], value, content)
            else:
                # Direct value assignment
                target[key] = value
        
        return target
    
    # Handle list-based location path
    elif isinstance(location_path, list):
        if not location_path:  # Empty list
            if isinstance(target, list):
                target.append(content)
            return target
        
        # Process each item in the list path
        for i, path_item in enumerate(location_path):
            if i >= len(target):
                # Expand target list if needed
                target.extend([{} for _ in range(i - len(target) + 1)])
            
            if isinstance(path_item, dict) or isinstance(path_item, list):
                target[i] = inject_at_location(target[i], path_item, content)
            else:
                # Direct value assignment
                target[i] = path_item
        
        return target
    
    # Default case
    return target

def find_empty_array_path(obj, path=""):
    """Find the path to the first empty array in a nested structure."""
    if isinstance(obj, dict):
        for key, value in obj.items():
            new_path = f"{path}.{key}" if path else key
            if isinstance(value, list) and not value:
                return new_path
            elif isinstance(value, dict):
                result = find_empty_array_path(value, new_path)
                if result:
                    return result
    return None

def find_deepest_empty_array(obj, path=""):
    """Find the deepest empty array in a nested structure."""
    deepest_path = None
    max_depth = -1
    
    def search_deepest(obj, current_path="", depth=0):
        nonlocal deepest_path, max_depth
        
        if isinstance(obj, dict):
            for key, value in obj.items():
                new_path = f"{current_path}.{key}" if current_path else key
                new_depth = depth + 1
                
                if isinstance(value, list) and not value:
                    if new_depth > max_depth:
                        max_depth = new_depth
                        deepest_path = new_path
                
                if isinstance(value, dict) or isinstance(value, list):
                    search_deepest(value, new_path, new_depth)
        
        elif isinstance(obj, list):
            for i, item in enumerate(obj):
                new_path = f"{current_path}[{i}]"
                if isinstance(item, dict) or isinstance(item, list):
                    search_deepest(item, new_path, depth + 1)
    
    search_deepest(obj)
    return deepest_path

def append_to_existing_file(inject_file_path, new_content, var, location=None):
    """Append new content to an existing file with placeholders replaced, possibly at a specific location."""
    # Use file-specific lock for thread safety
    file_lock = get_file_lock(inject_file_path)
    
    with file_lock:
        # Check if it's a JS/TS file and handle appropriately
        if is_js_ts_file(inject_file_path):
            append_to_existing_js_ts_file(inject_file_path, new_content, var, location)
            return
        
        # Handle comment-based location injection for JSON files
        if location and isinstance(location, str) and location.strip().startswith(('//','/*')):
            # Replace placeholders in the new content for the current variable
            processed_content = replace_placeholders(new_content, var)
            
            # Try to inject at the comment location
            if inject_at_comment_location(inject_file_path, processed_content, location):
                return
            else:
                print(f"[WARNING] Failed to inject at comment location '{location}' in {inject_file_path}, falling back to default behavior")
        
        # Special cases for specific JSON files with known structures
        if os.path.basename(inject_file_path) == "item_texture.json":
            # This part is intentional since item_texture.json has a specific structure
            if not os.path.exists(inject_file_path) or not load_existing_json(inject_file_path):
                # Initialize the file with the required structure
                existing_content = {
                    "resource_pack_name": "pack.name",
                    "texture_name": "atlas.items",
                    "texture_data": {}
                }
            else:
                existing_content = load_existing_json(inject_file_path)

            # Replace placeholders in the new content for the current variable
            new_content = replace_placeholders(new_content, var)

            # Merge the new content into the "texture_data" section
            if "texture_data" in existing_content and isinstance(existing_content["texture_data"], dict):
                for key, value in new_content.items():
                    replaced_key = replace_placeholders(key, var)  # Replace placeholders in the key
                    existing_content["texture_data"][replaced_key] = value
            else:
                print(f"Error: Invalid structure in {inject_file_path}. Overwriting file.")
                existing_content = {
                    "resource_pack_name": "pack.name",
                    "texture_name": "atlas.items",
                    "texture_data": new_content
                }
        
        elif os.path.basename(inject_file_path) == "terrain_texture.json":
            # This part is intentional since terrain_texture.json has a specific structure
            if not os.path.exists(inject_file_path) or not load_existing_json(inject_file_path):
                # Initialize the file with the required structure
                existing_content = {
                    "resource_pack_name": "vanilla",
                    "texture_name": "atlas.terrain",
                    "padding": 8,
                    "num_mip_levels": 4,
                    "texture_data": {}
                }
            else:
                existing_content = load_existing_json(inject_file_path)

            # Replace placeholders in the new content for the current variable
            processed_content = {}
            for key, value in new_content.items():
                replaced_key = replace_placeholders(key, var)  # Replace placeholders in the key
                replaced_value = replace_placeholders(value, var)  # Replace placeholders in the value
                processed_content[replaced_key] = replaced_value

            # Merge the new content into the "texture_data" section
            if "texture_data" in existing_content and isinstance(existing_content["texture_data"], dict):
                existing_content["texture_data"].update(processed_content)
            else:
                print(f"Error: Invalid structure in {inject_file_path}. Overwriting file.")
                existing_content = {
                    "resource_pack_name": "vanilla",
                    "texture_name": "atlas.terrain",
                    "padding": 8,
                    "num_mip_levels": 4,
                    "texture_data": processed_content
                }

        elif os.path.basename(inject_file_path) == "sound_definitions.json":
            # This part is intentional since sound_definitions.json has a specific structure
            if not os.path.exists(inject_file_path) or not load_existing_json(inject_file_path):
                # Initialize the file with the required structure
                existing_content = {
                    "format_version": "1.14.0",
                    "sound_definitions": {}
                }
            else:
                existing_content = load_existing_json(inject_file_path)

            # Replace placeholders in the new content for the current variable
            new_content = replace_placeholders(new_content, var)

            # Merge the new content into the "sound_definitions" section
            if "sound_definitions" in existing_content and isinstance(existing_content["sound_definitions"], dict):
                for key, value in new_content.items():
                    replaced_key = replace_placeholders(key, var)  # Replace placeholders in the key
                    existing_content["sound_definitions"][replaced_key] = value
            else:
                print(f"Error: Invalid structure in {inject_file_path}. Overwriting file.")
                existing_content = {
                    "format_version": "1.14.0",
                    "sound_definitions": new_content
                }

        else:
            # General case for other files
            existing_content = load_existing_json(inject_file_path)

            # Replace placeholders in the location path and new content
            if location and not (isinstance(location, str) and location.strip().startswith(('//','/*'))):
                location = replace_placeholders(location, var)
                print(f"Using location path: {location}")
            
            # Replace placeholders in the new content for the current variable
            new_content = replace_placeholders(new_content, var)
            
            # If there's a specific location to inject the content (non-comment based)
            if location and not (isinstance(location, str) and location.strip().startswith(('//','/*'))):
                existing_content = inject_at_location(existing_content, location, new_content)
            else:
                # Default behavior: merge at the root level
                if isinstance(existing_content, dict) and isinstance(new_content, dict):
                    for key, value in new_content.items():
                        replaced_key = replace_placeholders(key, var)  # Replace placeholders in the key
                        if replaced_key in existing_content:
                            print(f"Skipping existing key: {replaced_key} in {inject_file_path}")
                        else:
                            existing_content[replaced_key] = value
                else:
                    print(f"Error: Cannot merge non-dict content into {inject_file_path}. Overwriting file.")
                    existing_content = new_content

        # Write the updated content back to the file
        with open(inject_file_path, "w") as f:
            json.dump(existing_content, f, indent=4)

def inject_at_comment_location(file_path, new_content, location_comment):
    """
    Inject content at a specific comment location in a JSON file.
    
    Args:
        file_path: Path to the JSON file
        new_content: Content to inject
        location_comment: Comment string to search for (e.g., "// loop_file")
    
    Returns:
        bool: True if injection was successful, False otherwise
    """
    if not os.path.exists(file_path):
        return False
    
    with open(file_path, 'r') as f:
        content = f.read()
    
    # Find the comment location
    comment_patterns = [
        rf'//\s*{re.escape(location_comment.replace("//", "").strip())}',
        rf'/\*\s*{re.escape(location_comment.replace("//", "").strip())}\s*\*/'
    ]
    
    match = None
    for pattern in comment_patterns:
        match = re.search(pattern, content, re.IGNORECASE)
        if match:
            break
    
    if not match:
        log_verbose(f"Comment '{location_comment}' not found in {file_path}")
        return False
    
    # Check if we're inside an array by looking at the context
    # Look backwards from the comment to find if we're inside an array
    before_comment = content[:match.start()]
    
    # Find the last opening bracket before the comment
    last_open_bracket = before_comment.rfind('[')
    last_close_bracket = before_comment.rfind(']')
    
    # Check if we're inside an array (last [ is after last ])
    if last_open_bracket > last_close_bracket:
        # We're inside an array - find where to insert
        if isinstance(new_content, (dict, list)):
            content_str = json.dumps(new_content, indent=12)
            # Add proper indentation by replacing the first line's indentation
            lines = content_str.split('\n')
            if len(lines) > 1:
                # Multi-line JSON - ensure proper indentation
                indented_lines = [' ' * 12 + lines[0]] + [' ' * 12 + line for line in lines[1:]]
                content_str = '\n'.join(indented_lines)
            else:
                # Single line JSON
                content_str = ' ' * 12 + content_str
        else:
            # For string content, add quotes and proper indentation
            content_str = ' ' * 12 + json.dumps(new_content)
        
        # Look for existing content after the comment in the array
        # Find the closing bracket of the array
        after_comment = content[match.end():]
        bracket_count = 0
        closing_bracket_pos = -1
        
        for i, char in enumerate(after_comment):
            if char == '[':
                bracket_count += 1
            elif char == ']':
                if bracket_count == 0:
                    closing_bracket_pos = match.end() + i
                    break
                bracket_count -= 1
        
        if closing_bracket_pos == -1:
            print(f"Error: Could not find closing bracket for array in {file_path}")
            return False
        
        # Check if there are existing items between comment and closing bracket
        between_comment_and_bracket = content[match.end():closing_bracket_pos].strip()
        
        if between_comment_and_bracket:
            # There are existing items, add comma and insert before closing bracket
            # Find the position just before the closing bracket
            insert_pos = closing_bracket_pos
            # Look backwards to find the last non-whitespace character
            pos = closing_bracket_pos - 1
            while pos >= match.end() and content[pos].isspace():
                pos -= 1
            
            # Insert after the last item with a comma
            injection = f",\n{content_str}"
            insert_pos = pos + 1
        else:
            # Array is empty after comment, just insert the content
            injection = f"\n{content_str}\n{' ' * 10}"
            insert_pos = closing_bracket_pos
        
        # Insert the content
        new_file_content = content[:insert_pos] + injection + content[insert_pos:]
    else:
        # Not inside an array, inject as-is after the comment
        if isinstance(new_content, (dict, list)):
            injection = json.dumps(new_content, indent=4)
        else:
            injection = json.dumps(new_content)
        
        # Find position after comment and any whitespace
        insert_pos = match.end()
        while insert_pos < len(content) and content[insert_pos].isspace():
            insert_pos += 1
        
        new_file_content = content[:insert_pos] + injection + content[insert_pos:]
    
    # Write back to file
    with open(file_path, 'w') as f:
        f.write(new_file_content)
    
    return True

def append_to_existing_lang_file(inject_file_path, new_content, var):
    """Append new content to an existing .lang file with placeholders replaced."""
    # Use file-specific lock for thread safety
    file_lock = get_file_lock(inject_file_path)
    
    with file_lock:
        # Replace placeholders in the new content for the current variable
        new_content = replace_placeholders(new_content, var)

        # Convert the content to the .lang format
        lang_lines = []
        for key, value in new_content.items():
            replaced_key = replace_placeholders(key, var)  # Replace placeholders in the key
            replaced_value = replace_placeholders(value, var)  # Replace placeholders in the value
            lang_lines.append(f"{replaced_key}={replaced_value}")

        # Ensure the file exists and read its current content
        if os.path.exists(inject_file_path):
            with open(inject_file_path, "r") as f:
                existing_lines = f.readlines()
        else:
            existing_lines = []

        # Ensure the last line ends with a newline
        if existing_lines and not existing_lines[-1].endswith("\n"):
            existing_lines[-1] += "\n"

        # Avoid duplicate entries
        existing_lines_set = set(line.strip() for line in existing_lines)
        for line in lang_lines:
            if line not in existing_lines_set:
                existing_lines.append(line + "\n")

        # Write the updated content back to the file
        with open(inject_file_path, "w") as f:
            f.writelines(existing_lines)

def matches_nested_condition(var_value, condition_value):
    """
    Check if a variable value matches a condition value, supporting nested matching.
    
    Args:
        var_value: The value from the variable
        condition_value: The condition to match against
    
    Returns:
        bool: True if the condition matches
    """
    # If condition is an empty dict, just check for property existence
    if isinstance(condition_value, dict) and len(condition_value) == 0:
        return True
    
    # If both are dictionaries, check nested conditions
    if isinstance(var_value, dict) and isinstance(condition_value, dict):
        for key, value in condition_value.items():
            if key not in var_value:
                return False
            if not matches_nested_condition(var_value[key], value):
                return False
        return True
    
    # For non-dictionary values, do exact comparison
    return var_value == condition_value

def filter_variables(var_list, include_conditions=None, exclude_conditions=None):
    """
    Filter variables based on include and exclude conditions with support for nested matching.
    
    include_conditions: List of dictionaries or single dictionary. Only vars matching ALL properties of ANY dict are included.
    exclude_conditions: List of dictionaries or single dictionary. Vars matching ALL properties of ANY dict are excluded.
    
    If include_conditions is specified, only variables matching those conditions are included.
    If exclude_conditions is specified, variables matching those conditions are excluded.
    If both are specified, include is applied first, then exclude.
    
    Supports nested matching: {"multiplacement": {"count": 3}} will match any var with multiplacement.count == 3
    regardless of other properties in multiplacement.
    """
    if not var_list:
        return []
    
    # Convert single dictionaries to list format for consistency
    if include_conditions is not None and isinstance(include_conditions, dict):
        include_conditions = [include_conditions]
    if exclude_conditions is not None and isinstance(exclude_conditions, dict):
        exclude_conditions = [exclude_conditions]
    
    filtered_vars = var_list
    
    # Apply include filters if specified
    if include_conditions:
        included_vars = []
        for var in filtered_vars:
            for condition in include_conditions:
                # Check if all conditions are met using nested matching
                matches = True
                for key, value in condition.items():
                    if key not in var:
                        matches = False
                        break
                    if not matches_nested_condition(var[key], value):
                        matches = False
                        break
                
                if matches:
                    included_vars.append(var)
                    break
        filtered_vars = included_vars
    
    # Apply exclude filters if specified
    if exclude_conditions:
        final_vars = []
        for var in filtered_vars:
            exclude_this = False
            for condition in exclude_conditions:
                # Check if all conditions are met for exclusion using nested matching
                matches = True
                for key, value in condition.items():
                    if key not in var:
                        matches = False
                        break
                    if not matches_nested_condition(var[key], value):
                        matches = False
                        break
                
                if matches:
                    exclude_this = True
                    break
            if not exclude_this:
                final_vars.append(var)
        filtered_vars = final_vars
    
    return filtered_vars

def process_loop_file(config_path, bp_dir, rp_dir):
    """Process a single loop file and generate or update output files."""
    # Load the loop file configuration
    with open(config_path, "r") as config_file:
        content = config_file.read()
        clean_content = strip_json_comments(content)
        config = json.loads(clean_content)

    files = config.get("files", [])

    # Process each file configuration in the files array
    for file_config in files:
        var_list = file_config.get("var", [])
        file_templates = file_config.get("files", [])

        # Group templates by output path and variable to handle multiple component modifications
        output_templates = {}
        inject_templates = []
        
        # First pass: group output templates by variable and output path
        for file_template in file_templates:
            # Get the include and exclude conditions if they exist
            include_conditions = file_template.get("include", None)
            exclude_conditions = file_template.get("exclude", None)
            
            # Filter variables based on include/exclude conditions
            filtered_vars = filter_variables(var_list, include_conditions, exclude_conditions)
            
            # Skip if no variables match the conditions
            if not filtered_vars:
                continue

            # Handle injection templates separately
            if "inject" in file_template:
                inject_templates.append((file_template, filtered_vars))
            elif "output" in file_template:
                # Group by variable and output path
                for var in filtered_vars:
                    output_path = replace_placeholders(file_template["output"], var)
                    # Create a hashable key from the variable data
                    var_key = make_hashable(var)
                    key = (var_key, output_path)
                    
                    if key not in output_templates:
                        output_templates[key] = []
                    output_templates[key].append(file_template)
        
        # Process injection templates first
        for file_template, filtered_vars in inject_templates:
            # For JS/TS injections with a location, collect content in order and then apply
            if file_template.get("location") is not None:
                inject_path = file_template["inject"]
                location = file_template.get("location")
                
                # Check if this is a JS/TS file injection
                if any(inject_path.endswith(ext) for ext in ('.js', '.ts', '.jsx', '.tsx')):

                    # Create a list to store content in order
                    ordered_contents = []
                    
                    # First pass: collect all content in the original order of variables
                    # Iterate through the original var_list to preserve order
                    for var in var_list:
                        # Skip variables that were excluded by filters
                        if var not in filtered_vars:
                            continue
                            
                        # Replace any placeholders in the inject path
                        current_inject_path = replace_placeholders(inject_path, var)
                        
                        # Load content from "content" or "template"
                        if "content" in file_template:
                            content = file_template["content"]
                            if isinstance(content, dict) and ("include" in content or "exclude" in content):
                                # Skip if content has include/exclude filters that don't match
                                content_include = content.get("include")
                                content_exclude = content.get("exclude")
                                
                                # Convert single condition objects to list format
                                if content_include is not None and isinstance(content_include, dict):
                                    content_include = [content_include]
                                if content_exclude is not None and isinstance(content_exclude, dict):
                                    content_exclude = [content_exclude]
                                
                                if not filter_variables([var], content_include, content_exclude):
                                    continue
                            # Store the raw content with variable info for later processing
                            ordered_contents.append((var, content))
                        
                        elif "template" in file_template:
                            template_path = os.path.join(os.path.dirname(config_path), file_template["template"])
                            with open(template_path, "r") as template_file:
                                template_content = template_file.read()
                                # Store the raw template content with variable info
                                ordered_contents.append((var, template_content))
                    
                    # Now process the injection in correct order
                    if ordered_contents:
                        # Determine the base directory
                        if inject_path.startswith("BP/"):
                            base_dir = bp_dir
                            relative_inject_path = inject_path[3:]  # Remove "BP/" prefix
                        elif inject_path.startswith("RP/"):
                            base_dir = rp_dir
                            relative_inject_path = inject_path[3:]  # Remove "RP/" prefix
                        else:
                            raise ValueError(f"Invalid inject path prefix: {inject_path}")
                        
                        # Resolve the absolute inject path
                        inject_file_path = os.path.join(base_dir, relative_inject_path)
                        os.makedirs(os.path.dirname(inject_file_path), exist_ok=True)
                        
                        # Get existing content
                        existing_content = load_existing_file(inject_file_path) if os.path.exists(inject_file_path) else ""
                        
                        # IMPORTANT: When injecting at the same location, we need to process in reverse order
                        # since each new item will be inserted at the beginning of the previous insertion point
                        insertion_method = "after" if isinstance(location, dict) and "after" in location else \
                                          location if isinstance(location, str) else None
                        
                        # If we're using an "after" insertion, process in reverse to maintain original order
                        if insertion_method:
                            ordered_contents.reverse()
                            
                        # Process each content in order and build a combined content
                        for var, content in ordered_contents:
                            # Replace placeholders for this variable using JS/TS-specific function
                            processed_content = replace_placeholders_in_js_ts(content, var)
                            
                            # Replace placeholders in location if needed
                            current_location = replace_placeholders(location, var) if location else None
                            
                            # Apply this content to our running content string
                            existing_content = apply_js_ts_content(
                                existing_content, processed_content, current_location, inject_file_path
                            )
                        
                        # Write the final content back to the file
                        with open(inject_file_path, "w") as f:
                            f.write(existing_content)
                        
                        # Skip individual processing for this template since we've handled it in batch
                        continue
            
            # Process individual injections (non-grouped)
            for var in filtered_vars:
                if "inject" in file_template:
                    # Handle injection into existing files
                    inject_path = replace_placeholders(file_template["inject"], var)
                    location = file_template.get("location", None)

                    # Load content from "content" or "template"
                    if "content" in file_template:
                        # Check if content is a dictionary with include/exclude
                        content = file_template["content"]
                        if isinstance(content, dict) and ("include" in content or "exclude" in content):
                            # Extract include/exclude from content and remove them
                            content_include = content.pop("include", None)
                            content_exclude = content.pop("exclude", None)
                            
                            # Skip this variable if it doesn't pass the content filters
                            if not filter_variables([var], content_include, content_exclude):
                                continue
                        
                        file_content = content  # Don't replace placeholders yet
                    elif "template" in file_template:
                        template_path = os.path.join(os.path.dirname(config_path), file_template["template"])
                        
                        # Check if the template is a JS/TS file
                        if is_js_ts_file(template_path) or is_js_ts_file(inject_path):
                            # Handle as raw text for JS/TS files
                            with open(template_path, "r") as template_file:
                                template_content = template_file.read()
                                file_content = template_content  # Don't replace placeholders yet
                        else:
                            # Handle as JSON for other files
                            with open(template_path, "r") as template_file:
                                content = template_file.read()
                                clean_content = strip_json_comments(content)
                                template_content = json.loads(clean_content)
                                
                                # Check if template has include/exclude
                                if isinstance(template_content, dict) and ("include" in template_content or "exclude" in template_content):
                                    # Extract include/exclude from template and remove them
                                    template_include = template_content.pop("include", None)
                                    template_exclude = template_content.pop("exclude", None)
                                    
                                    # Skip this variable if it doesn't pass the template filters
                                    if not filter_variables([var], template_include, template_exclude):
                                        continue
                                
                                # Handle component modifications if present
                                if "component_modifications" in file_template:
                                    component_mods = replace_placeholders(file_template["component_modifications"], var)
                                    template_content = inject_components_into_template(template_content, component_mods)
                                    
                            file_content = template_content
                    else:
                        raise ValueError(f"File template must contain either 'content' or 'template': {file_template}")

                    # Determine the correct base directory (BP or RP)
                    if inject_path.startswith("BP/"):
                        base_dir = bp_dir
                        relative_inject_path = inject_path[3:]  # Remove "BP/" prefix
                    elif inject_path.startswith("RP/"):
                        base_dir = rp_dir
                        relative_inject_path = inject_path[3:]  # Remove "RP/" prefix
                    else:
                        raise ValueError(f"Invalid inject path prefix: {inject_path}")

                    # Resolve the absolute inject path
                    inject_file_path = os.path.join(base_dir, relative_inject_path)

                    # Append the content for each variable
                    os.makedirs(os.path.dirname(inject_file_path), exist_ok=True)
                    
                    if inject_file_path.endswith(".lang"):
                        append_to_existing_lang_file(inject_file_path, file_content, var)
                    elif is_js_ts_file(inject_file_path):
                        append_to_existing_js_ts_file(inject_file_path, file_content, var, location)
                    else:
                        append_to_existing_file(inject_file_path, file_content, var, location)
            if "inject" in file_template and file_template.get("location") is not None:
                inject_path = file_template["inject"]
                location = file_template.get("location")
                
                # Check if this is a JS/TS file injection
                if any(inject_path.endswith(ext) for ext in ('.js', '.ts', '.jsx', '.tsx')):

                    # Create a list to store content in order
                    ordered_contents = []
                    
                    # First pass: collect all content in the original order of variables
                    # Iterate through the original var_list to preserve order
                    for var in var_list:
                        # Skip variables that were excluded by filters
                        if var not in filtered_vars:
                            continue
                            
                        # Replace any placeholders in the inject path
                        current_inject_path = replace_placeholders(inject_path, var)
                        
                        # Load content from "content" or "template"
                        if "content" in file_template:
                            content = file_template["content"]
                            if isinstance(content, dict) and ("include" in content or "exclude" in content):
                                # Skip if content has include/exclude filters that don't match
                                content_include = content.get("include")
                                content_exclude = content.get("exclude")
                                
                                # Convert single condition objects to list format
                                if content_include is not None and isinstance(content_include, dict):
                                    content_include = [content_include]
                                if content_exclude is not None and isinstance(content_exclude, dict):
                                    content_exclude = [content_exclude]
                                
                                if not filter_variables([var], content_include, content_exclude):
                                    continue
                            # Store the raw content with variable info for later processing
                            ordered_contents.append((var, content))
                        
                        elif "template" in file_template:
                            template_path = os.path.join(os.path.dirname(config_path), file_template["template"])
                            with open(template_path, "r") as template_file:
                                template_content = template_file.read()
                                # Store the raw template content with variable info
                                ordered_contents.append((var, template_content))
                    
                    # Now process the injection in correct order
                    if ordered_contents:
                        # Determine the base directory
                        if inject_path.startswith("BP/"):
                            base_dir = bp_dir
                            relative_inject_path = inject_path[3:]  # Remove "BP/" prefix
                        elif inject_path.startswith("RP/"):
                            base_dir = rp_dir
                            relative_inject_path = inject_path[3:]  # Remove "RP/" prefix
                        else:
                            raise ValueError(f"Invalid inject path prefix: {inject_path}")
                        
                        # Resolve the absolute inject path
                        inject_file_path = os.path.join(base_dir, relative_inject_path)
                        os.makedirs(os.path.dirname(inject_file_path), exist_ok=True)
                        
                        # Get existing content
                        existing_content = load_existing_file(inject_file_path) if os.path.exists(inject_file_path) else ""
                        
                        # IMPORTANT: When injecting at the same location, we need to process in reverse order
                        # since each new item will be inserted at the beginning of the previous insertion point
                        insertion_method = "after" if isinstance(location, dict) and "after" in location else \
                                          location if isinstance(location, str) else None
                        
                        # If we're using an "after" insertion, process in reverse to maintain original order
                        if insertion_method:
                            ordered_contents.reverse()
                            
                        # Process each content in order and build a combined content
                        for var, content in ordered_contents:
                            # Replace placeholders for this variable using JS/TS-specific function
                            processed_content = replace_placeholders_in_js_ts(content, var)
                            
                            # Replace placeholders in location if needed
                            current_location = replace_placeholders(location, var) if location else None
                            
                            # Apply this content to our running content string
                            existing_content = apply_js_ts_content(
                                existing_content, processed_content, current_location, inject_file_path
                            )
                        
                        # Write the final content back to the file
                        with open(inject_file_path, "w") as f:
                            f.write(existing_content)
                        
                        # Skip individual processing for this template since we've handled it in batch
                        continue
        
        # Now process grouped output templates
        for (var_key, output_path), templates in output_templates.items():
            # Reconstruct variable dictionary from hashable key
            var = reconstruct_from_hashable(var_key)
            
            # Collect all component modifications from matching templates
            all_component_mods = []
            base_template = None
            base_content = None
            
            for file_template in templates:
                # Load the base template/content from the first template
                if base_template is None:
                    if "template" in file_template:
                        template_path = os.path.join(os.path.dirname(config_path), file_template["template"])
                        base_template = template_path
                    elif "content" in file_template:
                        base_content = file_template["content"]
                
                # Collect component modifications
                if "component_modifications" in file_template:
                    component_mods = replace_placeholders(file_template["component_modifications"], var)
                    all_component_mods.append(component_mods)
            
            # Generate the file content
            if base_template:
                # Check if the template path or the output path is a JS/TS file
                if is_js_ts_file(base_template) or is_js_ts_file(output_path):
                    # Handle as raw text for JS/TS files
                    with open(base_template, "r") as template_file:
                        template_content = template_file.read()
                        # Apply variable replacements directly to the text content
                        file_content = replace_placeholders_in_js_ts(template_content, var)
                else:
                    # Handle as JSON for other files
                    with open(base_template, "r") as template_file:
                        content = template_file.read()
                        clean_content = strip_json_comments(content)
                        template_content = json.loads(clean_content)
                        
                        # Check if template has include/exclude
                        if isinstance(template_content, dict) and ("include" in template_content or "exclude" in template_content):
                            # Extract include/exclude from template and remove them
                            template_include = template_content.pop("include", None)
                            template_exclude = template_content.pop("exclude", None)
                            
                            # Skip this variable if it doesn't pass the template filters
                            if not filter_variables([var], template_include, template_exclude):
                                continue
                        
                        # Merge all component modifications
                        if all_component_mods:
                            merged_mods = merge_component_modifications(all_component_mods)
                            template_content = inject_components_into_template(template_content, merged_mods)
                            log_verbose(f"Applied {len(all_component_mods)} component modifications to {output_path}")
                    
                    file_content = replace_placeholders(template_content, var)
            elif base_content:
                # Handle content-based templates
                content = base_content
                if isinstance(content, dict) and ("include" in content or "exclude" in content):
                    # Extract include/exclude from content and remove them
                    content_include = content.pop("include", None)
                    content_exclude = content.pop("exclude", None)
                    
                    # Skip this variable if it doesn't pass the content filters
                    if not filter_variables([var], content_include, content_exclude):
                        continue
                
                file_content = replace_placeholders(content, var)
            else:
                raise ValueError(f"No template or content found for output: {output_path}")
            
            # Determine the correct base directory (BP or RP)
            if output_path.startswith("BP/"):
                base_dir = bp_dir
                relative_output_path = output_path[3:]  # Remove "BP/" prefix
            elif output_path.startswith("RP/"):
                base_dir = rp_dir
                relative_output_path = output_path[3:]  # Remove "RP/" prefix
            else:
                raise ValueError(f"Invalid output path prefix: {output_path}")

            # Resolve the absolute output path
            output_file_path = os.path.join(base_dir, relative_output_path)

            # Create directory if it doesn't exist
            os.makedirs(os.path.dirname(output_file_path), exist_ok=True)
            
            # Write the content to the file based on its type
            if is_js_ts_file(output_file_path):
                # For JS/TS files, use the specialized replacement function
                file_content = replace_placeholders_in_js_ts(base_template if base_template else base_content, var)
                with open(output_file_path, "w") as f:
                    f.write(file_content)
            else:
                # For other files, use the existing function
                append_or_create_file(output_file_path, file_content)

def make_hashable(obj):
    """
    Convert a nested dictionary/list structure to a hashable representation.
    
    Args:
        obj: The object to make hashable (dict, list, or primitive)
    
    Returns:
        A hashable representation of the object
    """
    if isinstance(obj, dict):
        return tuple(sorted((k, make_hashable(v)) for k, v in obj.items()))
    elif isinstance(obj, list):
        return tuple(make_hashable(item) for item in obj)
    elif isinstance(obj, set):
        return tuple(sorted(make_hashable(item) for item in obj))
    else:
        # Primitive types (str, int, float, bool, None) are already hashable
        return obj

def reconstruct_from_hashable(hashable_obj):
    """
    Reconstruct the original object from its hashable representation.
    
    Args:
        hashable_obj: The hashable representation created by make_hashable()
    
    Returns:
        The reconstructed object
    """
    if isinstance(hashable_obj, tuple):
        # Check if this looks like a dictionary (tuple of key-value pairs)
        if hashable_obj and all(isinstance(item, tuple) and len(item) == 2 for item in hashable_obj):
            # This is a dictionary
            return {k: reconstruct_from_hashable(v) for k, v in hashable_obj}
        else:
            # This is a list
            return [reconstruct_from_hashable(item) for item in hashable_obj]
    else:
        # Primitive type, return as-is
        return hashable_obj

def merge_component_modifications(modifications_list):
    """
    Merge multiple component modifications into a single modification object.
    
    Args:
        modifications_list: List of component_modifications dictionaries
    
    Returns:
        Merged component modifications dictionary
    """
    merged = {
        "add_components": {},
        "remove_components": [],
        "modify_components": {},
        "add_permutation_components": {}
    }
    
    for mods in modifications_list:
        if not mods:
            continue
            
        # Merge add_components - later ones override earlier ones with same name
        if "add_components" in mods:
            merged["add_components"].update(mods["add_components"])
        
        # Collect remove_components - avoid duplicates
        if "remove_components" in mods:
            for component in mods["remove_components"]:
                if component not in merged["remove_components"]:
                    merged["remove_components"].append(component)
        
        # Merge modify_components - deep merge for nested dictionaries
        if "modify_components" in mods:
            for component_name, modifications in mods["modify_components"].items():
                if component_name not in merged["modify_components"]:
                    merged["modify_components"][component_name] = {}
                
                if isinstance(merged["modify_components"][component_name], dict) and isinstance(modifications, dict):
                    # Deep merge for dictionaries
                    merged["modify_components"][component_name].update(modifications)
                else:
                    # Replace entirely for non-dict values
                    merged["modify_components"][component_name] = modifications
        
        # Merge add_permutation_components
        if "add_permutation_components" in mods:
            for condition, components in mods["add_permutation_components"].items():
                if condition not in merged["add_permutation_components"]:
                    merged["add_permutation_components"][condition] = {}
                merged["add_permutation_components"][condition].update(components)
    
    # Remove empty sections
    merged = {k: v for k, v in merged.items() if v}
    
    return merged

def inject_components_into_template(template_content, component_modifications):
    """
    Inject components into a Minecraft block template.
    
    Args:
        template_content: The loaded JSON template content
        component_modifications: Dictionary specifying components to add/remove/modify
    
    Returns:
        Modified template content
    """
    if not isinstance(template_content, dict) or "minecraft:block" not in template_content:
        return template_content
    
    block_data = template_content["minecraft:block"]
    
    # Ensure components section exists
    if "components" not in block_data:
        block_data["components"] = {}
    
    components = block_data["components"]
    
    # Handle component modifications
    if "add_components" in component_modifications:
        for component_name, component_data in component_modifications["add_components"].items():
            components[component_name] = component_data
            print(f"Added component: {component_name}")
    
    if "remove_components" in component_modifications:
        for component_name in component_modifications["remove_components"]:
            if component_name in components:
                del components[component_name]
                print(f"Removed component: {component_name}")
    
    if "modify_components" in component_modifications:
        for component_name, modifications in component_modifications["modify_components"].items():
            if component_name in components:
                if isinstance(components[component_name], dict) and isinstance(modifications, dict):
                    # Deep merge modifications
                    components[component_name].update(modifications)
                    print(f"Modified component: {component_name}")
                else:
                    # Replace entirely
                    components[component_name] = modifications
                    print(f"Replaced component: {component_name}")
    
    # Handle permutation modifications
    if "add_permutation_components" in component_modifications and "permutations" in block_data:
        permutation_mods = component_modifications["add_permutation_components"]
        
        for permutation in block_data["permutations"]:
            if "components" not in permutation:
                permutation["components"] = {}
            
            perm_components = permutation["components"]
            
            # Check if this permutation matches any conditions
            for condition_pattern, components_to_add in permutation_mods.items():
                permutation_condition = permutation.get("condition", "")
                
                # Simple pattern matching - you can make this more sophisticated
                if condition_pattern == "*" or condition_pattern in permutation_condition:
                    for comp_name, comp_data in components_to_add.items():
                        perm_components[comp_name] = comp_data
                        print(f"Added component {comp_name} to permutation with condition: {permutation_condition}")
    
    return template_content

def evaluate_condition(condition, var):
    """
    Evaluate a simple condition against variable data.
    
    Args:
        condition: String condition to evaluate
        var: Variable data dictionary
    
    Returns:
        Boolean result of condition evaluation
    """
    try:
        # Handle simple equality checks like "${waterloggable}" or "${waterloggable} == true"
        if condition.startswith("${") and condition.endswith("}"):
            # Extract variable name
            var_name = condition[2:-1]
            if var_name in var:
                value = var[var_name]
                # Convert to boolean
                if isinstance(value, bool):
                    return value
                elif isinstance(value, str):
                    return value.lower() in ['true', 'yes', '1']
                elif isinstance(value, (int, float)):
                    return value != 0
                else:
                    return bool(value)
        
        # For more complex conditions, you could add an expression evaluator here
        return False
    except:
        return False

def process_all_loop_files(loop_file_dir, bp_dir, rp_dir, max_workers=None):
    """Process all JSON files in the loop_file directory using multithreading."""
    # Get all loop files to process
    loop_files = []
    for file_name in os.listdir(loop_file_dir):
        if file_name.endswith(".json") and not file_name.startswith("_"):
            config_path = os.path.join(loop_file_dir, file_name)
            loop_files.append((config_path, bp_dir, rp_dir))
    
    if not loop_files:
        print("No loop files found to process.")
        return
    
    print(f"Processing {len(loop_files)} loop files...")
    
    # Use ThreadPoolExecutor for parallel processing
    # Default to min(32, number of files + 4) workers, or use specified max_workers
    if max_workers is None:
        max_workers = min(32, len(loop_files) + 4)
    
    error_count = 0
    processed_count = 0
    
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        # Submit all loop file processing tasks
        future_to_file = {
            executor.submit(process_single_loop_file, config_path, bp_dir, rp_dir): config_path 
            for config_path, bp_dir, rp_dir in loop_files
        }
        
        # Process completed tasks as they finish
        for future in as_completed(future_to_file):
            config_path = future_to_file[future]
            try:
                future.result()  # This will raise any exception that occurred
                processed_count += 1
            except Exception as e:
                print(f"[ERROR] Error processing {os.path.basename(config_path)}: {e}")
                error_count += 1
    
    # Print summary
    if error_count > 0:
        print(f"Completed with {error_count} errors out of {len(loop_files)} files")
    else:
        print(f"Successfully processed all {processed_count} loop files!")

def process_single_loop_file(config_path, bp_dir, rp_dir):
    """Process a single loop file - wrapper for thread safety."""
    try:
        process_loop_file(config_path, bp_dir, rp_dir)
    except Exception as e:
        print(f"[ERROR] Error in {os.path.basename(config_path)}: {e}")
        raise

def main():
    # Check for command line arguments
    if len(sys.argv) > 1:
        # Process specific file(s) passed as arguments
        config_path = sys.argv[1]
        bp_dir = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.getcwd(), "packs", "BP")
        rp_dir = sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.getcwd(), "packs", "RP")
        
        print(f"Processing single file: {config_path}")
        try:
            process_loop_file(config_path, bp_dir, rp_dir)
        except Exception as e:
            import traceback
            print(f"[ERROR] Error processing {os.path.basename(config_path)}: {e}")
            traceback.print_exc()
            sys.exit(1)
        return
    
    # Load settings from the Regolith pipeline
    try:
        project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../"))
        loop_file_dir = os.path.join(project_root, "data/loop_file")
        bp_dir = os.getenv("BP_PATH", os.path.join(os.getcwd(), "BP"))
        rp_dir = os.getenv("RP_PATH", os.path.join(os.getcwd(), "RP"))

        # Check if user wants to control thread count via environment variable
        max_workers = None
        if "LOOP_FILE_THREADS" in os.environ:
            try:
                max_workers = int(os.environ["LOOP_FILE_THREADS"])
                print(f"Using {max_workers} threads (from LOOP_FILE_THREADS)")
            except ValueError:
                print("Invalid LOOP_FILE_THREADS value, using default thread count")
        
        # Show verbose logging status
        if VERBOSE_LOGGING:
            print("Verbose logging enabled (LOOP_FILE_VERBOSE=true)")

        # Process all loop files in the directory with multithreading
        process_all_loop_files(loop_file_dir, bp_dir, rp_dir, max_workers)
        
    except Exception as e:
        print(f"Error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
