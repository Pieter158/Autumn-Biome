#!/usr/bin/env python3
"""
Script to update all block format versions to 1.21.100 and add custom component properties
"""

import os
import json
import glob
import re
from pathlib import Path

def find_block_files(blocks_dir):
    """Find all JSON block files in the blocks directory and subdirectories."""
    if not os.path.exists(blocks_dir):
        print(f"Blocks directory not found: {blocks_dir}")
        return []
    
    # Use recursive pattern to find all .json files in subdirectories
    pattern = os.path.join(blocks_dir, "**", "*.json")
    return glob.glob(pattern, recursive=True)

def remove_json_comments(content):
    """Remove both single-line (//) and multi-line (/* */) comments from JSON content."""
    # First remove multi-line comments
    content = re.sub(r'/\*.*?\*/', '', content, flags=re.DOTALL)
    
    # Then remove single-line comments
    lines = content.split('\n')
    cleaned_lines = []
    for line in lines:
        if '//' in line:
            comment_pos = line.find('//')
            cleaned_line = line[:comment_pos].rstrip()
            if cleaned_line.strip():
                cleaned_lines.append(cleaned_line)
        else:
            cleaned_lines.append(line)
    
    return '\n'.join(cleaned_lines)

def update_block_format_version(file_path, target_version="1.21.100"):
    """Update the format_version in a single block file."""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()
        
        # Skip empty files
        if not content.strip():
            return None, None
        
        # Remove both single-line and multi-line comments for JSON parsing
        cleaned_content = remove_json_comments(content)
        
        try:
            data = json.loads(cleaned_content)
        except json.JSONDecodeError as e:
            print(f"Error parsing JSON in {file_path}: {e}")
            return None, None
        
        # Check if format_version exists and needs updating
        if 'format_version' in data:
            old_version = data['format_version']
            if old_version != target_version:
                # Replace the format_version line in the original content
                old_version_pattern = f'"format_version": "{old_version}"'
                new_version_pattern = f'"format_version": "{target_version}"'
                updated_content = content.replace(old_version_pattern, new_version_pattern)
                
                with open(file_path, 'w', encoding='utf-8') as f:
                    f.write(updated_content)
                
                return old_version, target_version
        
        return None, None
        
    except Exception as e:
        print(f"Error processing {file_path}: {e}")
        return None, None

def add_custom_component_properties(content):
    """Add custom component properties for each component in minecraft:custom_components array."""
    try:
        # Remove both single-line and multi-line comments for JSON parsing
        cleaned_content = remove_json_comments(content)
        
        try:
            data = json.loads(cleaned_content)
        except json.JSONDecodeError:
            return content, []
        
        # Check if this is a 1.21.100 format version file
        if data.get('format_version') != '1.21.100':
            return content, []
        
        changes_made = []
        updated_content = content
        
        # Find and replace each custom_components section
        def add_properties_after_custom_components(match):
            original_section = match.group(0)
            # Extract the custom components list
            components_match = re.search(r'\[([^\]]*)\]', original_section)
            if components_match:
                components_content = components_match.group(1)
                # Extract component names from the array
                component_names = re.findall(r'"([^"]+)"', components_content)
                
                # Check if these properties already exist in the file
                existing_properties = []
                for component_name in component_names:
                    # Look for the property in the content
                    prop_pattern = rf'"{re.escape(component_name)}"\s*:\s*{{'
                    if re.search(prop_pattern, content):
                        existing_properties.append(component_name)
                
                # Only add properties that don't exist
                new_properties = [name for name in component_names if name not in existing_properties]
                
                if new_properties:
                    # Build the additional properties
                    additional_properties = []
                    for component_name in new_properties:
                        additional_properties.append(f'      "{component_name}": {{}}')
                        changes_made.append(f"Added {component_name} property")
                    
                    if additional_properties:
                        properties_text = ',\n' + ',\n'.join(additional_properties)
                        # Mark that we added properties so we can remove the array later
                        changes_made.append(f"Marked custom_components array for removal")
                        return original_section + properties_text
            
            return original_section
        
        # Apply the replacement for all custom_components sections
        pattern = r'"minecraft:custom_components"\s*:\s*\[[^\]]*\]'
        updated_content = re.sub(pattern, add_properties_after_custom_components, updated_content)
        
        # Remove the minecraft:custom_components array if we added properties
        if any("Added " in change for change in changes_made):
            # Remove the minecraft:custom_components array entirely
            removal_pattern = r'"minecraft:custom_components"\s*:\s*\[[^\]]*\],?\n?'
            updated_content = re.sub(removal_pattern, '', updated_content)
            changes_made.append("Removed minecraft:custom_components array")
            
            # Clean up any double commas or trailing commas that might be left
            updated_content = re.sub(r',\s*,', ',', updated_content)  # Remove double commas
            updated_content = re.sub(r',\s*\}', '}', updated_content)  # Remove trailing commas before }
        
        return updated_content, changes_made
        
    except Exception as e:
        return content, [f"Error: {str(e)}"]

def main():
    """Main function to update all block format versions and add custom component properties."""
    # Get the script directory and find the blocks folder and templates folder
    script_dir = os.path.dirname(os.path.abspath(__file__))
    blocks_dir = os.path.join(script_dir, "packs", "BP", "blocks")
    templates_dir = os.path.join(script_dir, "data", "loop_file", "templates", "blocks")
    
    print("Minecraft Block Format Version Updater & Custom Component Property Manager")
    print("=" * 80)
    print(f"Searching for block files in: {blocks_dir}")
    print(f"Searching for template files in: {templates_dir}")
    
    # Find all block files
    block_files = find_block_files(blocks_dir)
    
    # Find all template files
    # Find all template files
    template_files = find_block_files(templates_dir)
    
    # Combine all files
    all_files = block_files + template_files
    
    if not all_files:
        print("No block or template files found!")
        return
    
    print(f"Found {len(block_files)} block files")
    print(f"Found {len(template_files)} template files")
    print(f"Total files to process: {len(all_files)}")
    print()
    
    target_version = "1.21.100"
    updated_count = 0
    component_updates_count = 0
    
    for file_path in all_files:
        relative_path = os.path.relpath(file_path, script_dir)
        
        # Update format version
        old_version, new_version = update_block_format_version(file_path, target_version)
        
        if old_version and new_version:
            updated_count += 1
            print(f"✓ {relative_path}")
            print(f"  {old_version} -> {new_version}")
        elif old_version is None and new_version is None:
            # Check if it's already the target version or error
            try:
                with open(file_path, 'r', encoding='utf-8') as f:
                    content = f.read().strip()
                if content and target_version in content:
                    print(f"- {relative_path} (already {target_version})")
                else:
                    print(f"✗ {relative_path} (error processing)")
                    continue
            except:
                print(f"✗ {relative_path} (error reading)")
                continue
        else:
            print(f"- {relative_path} (already {target_version})")
        
        # Add custom component properties for all files
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                current_content = f.read()
            
            updated_content, component_changes = add_custom_component_properties(current_content)
            
            if component_changes:
                with open(file_path, 'w', encoding='utf-8') as f:
                    f.write(updated_content)
                component_updates_count += 1
                for change in component_changes:
                    print(f"    + {change}")
        
        except Exception as e:
            print(f"    ! Error adding component properties: {e}")
    
    print()
    print(f"Summary:")
    print(f"  Total files processed: {len(all_files)}")
    print(f"    - Block files: {len(block_files)}")
    print(f"    - Template files: {len(template_files)}")
    print(f"  Format version updates: {updated_count}")
    print(f"  Custom component updates: {component_updates_count}")
    print(f"  Target version: {target_version}")
    
    if updated_count == 0:
        print("  All files were already up to date for format version!")
    
    if component_updates_count == 0:
        print("  No custom component properties needed to be added!")

if __name__ == "__main__":
    main()
