import os
import sys
import json
import re
import shutil
from PIL import Image

def remove_json_comments(json_string):
    """Remove // comments from a JSON string."""
    return re.sub(r"//.*", "", json_string)

def append_to_texture_json(add_to, base_identifier, texture_name, rp_dir, texture_path):
    """Append texture identifiers to the appropriate texture JSON file."""
    texture_file = "terrain_texture.json" if add_to == "terrain_texture" else "item_texture.json"
    texture_json_path = os.path.join(rp_dir, "textures", texture_file)

    # Ensure the texture JSON file exists or load its contents
    if os.path.exists(texture_json_path):
        with open(texture_json_path, "r") as f:
            raw_json = f.read()
            cleaned_json = remove_json_comments(raw_json)
            texture_data = json.loads(cleaned_json)
    else:
        texture_data = {"texture_data": {}}

    # Create the identifier in the format expected by the game
    identifier = f"{base_identifier}:{texture_name}"

    # Skip adding the entry if it already exists
    if identifier in texture_data["texture_data"]:
        print(f"Skipping existing texture identifier: {identifier}")
        return

    # Add the new texture entry
    texture_data["texture_data"][identifier] = {"textures": texture_path}

    # Save the updated texture JSON
    with open(texture_json_path, "w") as f:
        json.dump(texture_data, f, indent=4)
        print(f"Updated {texture_file} with {identifier}")

def update_geometry_file(geo_file_path, material_textures, model_name, base_identifier):
    """
    Update the geometry file to use the split material textures instead of UV mapping.
    """
    print(f"Updating geometry file: {geo_file_path}")
    
    # Create a backup of the original file
    backup_path = geo_file_path + ".backup"
    if not os.path.exists(backup_path):
        shutil.copy2(geo_file_path, backup_path)
        print(f"Created backup at: {backup_path}")
    
    # Load the geometry file
    with open(geo_file_path, 'r') as f:
        raw_json = f.read()
        cleaned_json = remove_json_comments(raw_json)
        geo_data = json.loads(cleaned_json)
    
    # Track if we made changes
    changes_made = False
    
    # Process each model in the geometry file
    for model in geo_data.get('minecraft:geometry', []):
        model_identifier = model.get('description', {}).get('identifier', '')
        print(f"Processing model: {model_identifier}")
        
        # First, check if the model has render_controllers array
        if 'render_controllers' not in model:
            model['render_controllers'] = []
        
        # Create a unique render controller name
        render_controller_name = f"{base_identifier}:entity.{model_name}.split_texture"
        
        # Add a render controller reference if not already present
        render_controller_ref = f"controller.render.{model_name}_split"
        if render_controller_ref not in model['render_controllers']:
            model['render_controllers'].append(render_controller_ref)
            changes_made = True
            print(f"Added render controller reference: {render_controller_ref}")
        
        # Update the material references in each cube
        for bone in model.get('bones', []):
            bone_name = bone.get('name', '')
            print(f"  Processing bone: {bone_name}")
            
            for cube_index, cube in enumerate(bone.get('cubes', [])):
                if 'uv' in cube:
                    new_uv = {}
                    for face, face_data in cube['uv'].items():
                        if isinstance(face_data, dict) and 'material_instance' in face_data:
                            material = face_data['material_instance']
                            if material in material_textures:
                                # Keep the rotation but simplify the UV to use the entire texture
                                new_uv[face] = {
                                    'texture': f"{base_identifier}:{model_name}_{material}",
                                    'uv': [0, 0],
                                    'uv_size': [16, 16]
                                }
                                
                                # Preserve rotation if present
                                if 'uv_rotation' in face_data:
                                    new_uv[face]['uv_rotation'] = face_data['uv_rotation']
                                
                                print(f"    Updated UV for {material} in face {face}")
                                changes_made = True
                    
                    # Replace the UV section with our new mappings
                    if new_uv:
                        cube['uv'] = new_uv
    
    # If we made changes, write the updated geometry file
    if changes_made:
        print(f"Writing updated geometry file")
        with open(geo_file_path, 'w') as f:
            json.dump(geo_data, f, indent=2)
    else:
        print(f"No changes needed for geometry file")
    
    # Create a render controller file to reference the split textures
    create_render_controller(model_name, base_identifier, material_textures)
    
    return changes_made

def create_render_controller(model_name, base_identifier, material_textures):
    """
    Create a render controller file for the split textures.
    """
    project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../"))
    rp_dir = os.getenv("RP_PATH", os.path.join(project_root, "packs/RP"))
    
    # Create the render_controllers directory if it doesn't exist
    render_controller_dir = os.path.join(rp_dir, "render_controllers")
    os.makedirs(render_controller_dir, exist_ok=True)
    
    # Define the render controller file path
    rc_file_path = os.path.join(render_controller_dir, f"{model_name}_split.render_controllers.json")
    
    # Create the render controller content
    rc_data = {
        "format_version": "1.10.0",
        "render_controllers": {
            f"controller.render.{model_name}_split": {
                "geometry": "Geometry.default",
                "materials": [
                    {"*": "Material.default"}
                ],
                "textures": []
            }
        }
    }
    
    # Add texture references for each material
    for material in material_textures.keys():
        texture_id = f"{base_identifier}:{model_name}_{material}"
        rc_data["render_controllers"][f"controller.render.{model_name}_split"]["textures"].append(
            {material: texture_id}
        )
    
    # Write the render controller file
    with open(rc_file_path, 'w') as f:
        json.dump(rc_data, f, indent=2)
    
    print(f"Created render controller at: {rc_file_path}")

def extract_uv_faces(geo_file_path, texture_source_path, output_base_path, model_name, rp_dir, base_identifier, add_to):
    """
    Extract faces from a texture based on UV mappings in a geo.json file
    and save them as individual 16x16 textures.
    """
    print(f"Processing geometry file: {geo_file_path}")
    print(f"Source texture: {texture_source_path}")
    print(f"Output base path: {output_base_path}")
    print(f"Resource pack directory: {rp_dir}")
    
    # Load the geo.json file
    with open(geo_file_path, 'r') as f:
        raw_json = f.read()
        cleaned_json = remove_json_comments(raw_json)
        geo_data = json.loads(cleaned_json)
    
    # Load the source texture
    source_texture = Image.open(texture_source_path)
    print(f"Loaded source texture: {source_texture.width}x{source_texture.height}")
    
    # Extract the model's bones and cubes
    models = geo_data.get('minecraft:geometry', [])
    
    # Track all valid UVs we find
    all_material_instances = set()
    material_to_uvs = {}
    
    # First pass: collect all material instances and their UVs
    for model in models:
        description = model.get('description', {})
        texture_width = description.get('texture_width', 64)
        texture_height = description.get('texture_height', 64)
        
        print(f"Processing model: {description.get('identifier', 'unknown')} with dimensions {texture_width}x{texture_height}")
        
        for bone in model.get('bones', []):
            bone_name = bone.get('name', 'unnamed_bone')
            print(f"  Found bone: {bone_name}")
            
            for cube_index, cube in enumerate(bone.get('cubes', [])):
                print(f"    Processing cube #{cube_index+1}")
                if 'uv' not in cube:
                    print(f"    No UV data in cube")
                    continue
                    
                for face_name, face_data in cube.get('uv', {}).items():
                    if not isinstance(face_data, dict):
                        print(f"    Invalid face data for {face_name}: {face_data}")
                        continue
                    
                    # If no material_instance is specified, use the face name as material
                    material = face_data.get('material_instance', face_name)
                    all_material_instances.add(material)
                    
                    # Get UV coordinates
                    uv = face_data.get('uv', [0, 0])
                    uv_size = face_data.get('uv_size', [0, 0])
                    
                    # Skip invalid UVs
                    if not uv_size or uv_size[0] <= 0 or uv_size[1] <= 0:
                        print(f"    Invalid UV size for {material} in face {face_name}: {uv_size}")
                        continue
                    
                    # Store UV details for each material
                    if material not in material_to_uvs:
                        material_to_uvs[material] = []
                    
                    # Calculate pixel coordinates in the source texture
                    x1 = int(uv[0] / texture_width * source_texture.width)
                    y1 = int(uv[1] / texture_height * source_texture.height)
                    x2 = int((uv[0] + uv_size[0]) / texture_width * source_texture.width)
                    y2 = int((uv[1] + uv_size[1]) / texture_height * source_texture.height)
                    
                    # Ensure valid pixel ranges
                    x1 = max(0, min(x1, source_texture.width - 1))
                    y1 = max(0, min(y1, source_texture.height - 1))
                    x2 = max(x1 + 1, min(x2, source_texture.width))
                    y2 = max(y1 + 1, min(y2, source_texture.height))
                    
                    rotation = face_data.get('uv_rotation', 0)
                    
                    material_to_uvs[material].append({
                        'region': (x1, y1, x2, y2),
                        'rotation': rotation,
                        'face': face_name
                    })
                    print(f"    Found {material} in face {face_name}: UV ({x1},{y1})-({x2},{y2}) rotation {rotation}")
    
    # If no material instances were found or no valid UVs, use the entire texture with standard faces
    if not all_material_instances or not any(material_to_uvs.values()):
        print("No valid material UVs found, using standard face extraction...")
        standard_faces = ['north', 'south', 'east', 'west', 'up', 'down']
        
        # Map standard face names to more intuitive names
        face_mapping = {
            'north': 'front',
            'south': 'back', 
            'east': 'right',
            'west': 'left',
            'up': 'top',
            'down': 'bottom'
        }
        
        all_material_instances = set(face_mapping.values())
        material_to_uvs = {}
        
        # Create simple UV mappings for the entire texture
        width, height = source_texture.width, source_texture.height
        
        # Divide the texture into face regions (standard cube unwrap)
        material_regions = {
            'front': (width//4, height//3, width//4*2, height//3*2),    # Center front
            'back': (width//4*3, height//3, width, height//3*2),        # Right side
            'right': (width//2, height//3, width//4*3, height//3*2),    # Right of front
            'left': (0, height//3, width//4, height//3*2),              # Left of front
            'top': (width//4, 0, width//2, height//3),                  # Top
            'bottom': (width//4, height//3*2, width//2, height)         # Bottom
        }
        
        for material, region in material_regions.items():
            material_to_uvs[material] = [{'region': region, 'rotation': 0, 'face': material}]
    
    print(f"Found material instances: {all_material_instances}")
    
    # Create textures for each material instance
    material_textures = {}
    
    # Process each material and create a texture from its UVs
    for material in all_material_instances:
        if material not in material_to_uvs or not material_to_uvs[material]:
            print(f"Skipping {material} - no valid UV regions")
            continue
            
        # Find the largest UV region for this material
        largest_uv = max(material_to_uvs[material], key=lambda x: 
                        (x['region'][2] - x['region'][0]) * (x['region'][3] - x['region'][1]))
        
        region = largest_uv['region']
        rotation = largest_uv['rotation']
        
        print(f"Using region {region} for {material}")
        
        # Extract the texture from the source image
        try:
            face_texture = source_texture.crop(region)
            
            # Check if the extracted texture is empty (all transparent or black)
            if face_texture.getbbox() is None or sum(face_texture.convert("RGB").getextrema()[0]) == 0:
                print(f"Warning: Extracted texture for {material} is empty, using colored placeholder")
                # Create a colored placeholder texture instead
                colors = {
                    'front': (255, 0, 0, 255),    # Red
                    'back': (0, 255, 0, 255),     # Green
                    'side': (0, 0, 255, 255),     # Blue
                    'top': (255, 255, 0, 255),    # Yellow
                    'down': (255, 0, 255, 255),   # Magenta
                    'right': (0, 255, 255, 255),  # Cyan
                    'left': (128, 0, 255, 255),   # Purple
                    'bottom': (128, 128, 0, 255)  # Olive
                }
                default_color = (128, 128, 128, 255)  # Gray
                face_texture = Image.new('RGBA', (16, 16), colors.get(material, default_color))
            else:
                # Rotate if needed
                if rotation == 90:
                    face_texture = face_texture.transpose(Image.ROTATE_90)
                elif rotation == 180:
                    face_texture = face_texture.transpose(Image.ROTATE_180)
                elif rotation == 270:
                    face_texture = face_texture.transpose(Image.ROTATE_270)
                
                # Resize to 16x16
                face_texture = face_texture.resize((16, 16), Image.LANCZOS)
        except Exception as e:
            print(f"Error extracting texture for {material}: {e}")
            # Create a fallback texture
            face_texture = Image.new('RGBA', (16, 16), (255, 0, 0, 128))
            
        material_textures[material] = face_texture
    
    # Define the texture folder path before using it
    texture_folder_path = os.path.join(rp_dir, output_base_path)
    
    # Ensure the output directory exists
    os.makedirs(texture_folder_path, exist_ok=True)
    
    # Save each texture
    for material, texture in material_textures.items():
        texture_filename = f"{material}.png"
        texture_output_path = os.path.join(output_base_path, texture_filename)
        full_output_path = os.path.join(rp_dir, texture_output_path)
        
        print(f"Saving texture to: {full_output_path}")
        texture.save(full_output_path)
        
        # Register the texture in terrain_texture.json
        texture_id = f"{model_name}_{material}"
        texture_path = texture_output_path.replace(".png", "").replace("\\", "/")
        append_to_texture_json(add_to, base_identifier, texture_id, rp_dir, texture_path)
    
    # Update the geometry file to use the split textures
    update_geometry_file(geo_file_path, material_textures, model_name, base_identifier)
    
    print(f"Saved {len(material_textures)} textures to {texture_folder_path}")
    return len(material_textures)

if __name__ == "__main__":
    # Load settings from all configuration files in the folder
    try:
        # Adjust the path to locate the config folder in the original project directory
        project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../"))
        print(f"Project root: {project_root}")
        
        config_folder = os.path.join(project_root, "data/texture_splitter")
        print(f"Config folder: {config_folder}")
        
        configs = []

        # Iterate through all .json files in the folder
        if os.path.exists(config_folder):
            for file_name in os.listdir(config_folder):
                if file_name.endswith(".json"):
                    config_path = os.path.join(config_folder, file_name)
                    print(f"Loading config file: {config_path}")
                    with open(config_path, "r") as config_file:
                        raw_config = config_file.read()
                        cleaned_config = remove_json_comments(raw_config)
                        settings = json.loads(cleaned_config)
                        if "models" in settings:
                            configs.extend(settings["models"])
        else:
            print(f"Config folder not found: {config_folder}")
            sys.exit(1)
    except (FileNotFoundError, KeyError, json.JSONDecodeError) as e:
        print(f"Error loading configuration: {e}")
        print("Please ensure the configuration files exist and are valid.")
        sys.exit(1)

    # Get the RP directory from the Regolith pipeline
    rp_dir = os.getenv("RP_PATH", os.path.join(project_root, "packs/RP"))
    rp_dir = os.path.abspath(rp_dir)
    print(f"Resource Pack directory: {rp_dir}")

    # Process each model
    for config in configs:
        try:
            # Get configuration values with proper default fallbacks
            geo_path = os.path.join(project_root, config.get("geo_path", ""))
            texture_path = os.path.join(project_root, config.get("texture_path", ""))
            output_folder = config.get("output_folder", "textures/sb/ob/blocks/statue/split")
            model_name = config.get("model_name", os.path.basename(geo_path).split('.')[0])
            base_identifier = config.get("base_identifier", "solidblocks")
            add_to = config.get("add_to", "terrain_texture")
            
            print(f"\nProcessing model: {model_name}")
            print(f"  Geo file: {geo_path}")
            print(f"  Texture: {texture_path}")
            print(f"  Output: {output_folder}")
            
            if not os.path.exists(geo_path):
                print(f"Error: Geo file not found at {geo_path}")
                continue
                
            if not os.path.exists(texture_path):
                print(f"Error: Texture file not found at {texture_path}")
                continue
                
            # Extract and save textures
            num_textures = extract_uv_faces(
                geo_path, 
                texture_path, 
                output_folder, 
                model_name, 
                rp_dir,
                base_identifier, 
                add_to
            )
            
            print(f"Successfully processed {model_name}: Created {num_textures} textures")
            
        except Exception as e:
            print(f"Error processing model: {e}")
            import traceback
            traceback.print_exc()
