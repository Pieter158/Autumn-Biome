import json
import base64
import os
import random
import string
import sys

def generate_random_filename(original_name: str, extension=".json"):
    random.seed(original_name)
    return ''.join(random.choices(string.ascii_lowercase + string.digits, k=8)) + extension

def obfuscate_files_in_directory(directory, include_folders):
    def should_process_path(rel_path):
        # Convert Windows path separators to forward slashes for consistency
        rel_path = rel_path.replace('\\', '/')
        for folder in include_folders:
            # Check if path exactly matches or is a subdirectory of any included folder
            if rel_path == folder or rel_path.startswith(f"{folder}/"):
                return True
        return False

    for root, dirs, files in os.walk(directory, topdown=False):
        relative_path = os.path.relpath(root, directory)
        if should_process_path(relative_path):
            # Process files
            for file in files:
                if file.endswith('.json'):
                    file_path = os.path.join(root, file)
                    new_file_name = generate_random_filename(file)
                    new_file_path = os.path.join(root, new_file_name)
                    os.rename(file_path, new_file_path)
                    print(f"Renamed {file_path} to {new_file_path}")
            
            # Process directories
            for dir in dirs:
                dir_path = os.path.join(root, dir)
                new_dir_name = generate_random_filename(dir, extension="")
                new_dir_path = os.path.join(root, new_dir_name)
                os.rename(dir_path, new_dir_path)
                print(f"Renamed directory {dir_path} to {new_dir_path}")

if __name__ == "__main__":
    # Get settings from the filter arguments
    settings = {}
    try:
        # Check if settings were passed as command line argument
        if len(sys.argv) > 1:
            settings = json.loads(sys.argv[1])
        if 'include_folders' not in settings:
            raise ValueError("include_folders not specified in settings")
        include_folders = settings['include_folders']
    except Exception as e:
        print(f"Error: {e}")
        print("Please specify include_folders in the filter settings")
        sys.exit(1)

    directories = ["./BP/", "./RP/"]
    for directory in directories:
        obfuscate_files_in_directory(directory, include_folders)
