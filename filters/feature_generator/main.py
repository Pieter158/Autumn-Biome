import json
from pathlib import Path
import hashlib
import os
import shutil
import random
from concurrent.futures import ThreadPoolExecutor, as_completed
from threading import Lock
import threading

# Thread-safe file operation locks
file_locks = {}
file_locks_mutex = Lock()

def get_file_lock(file_path):
    """Get or create a lock for a specific file path to ensure thread-safe operations."""
    with file_locks_mutex:
        if file_path not in file_locks:
            file_locks[file_path] = Lock()
        return file_locks[file_path]

FEATURES_PATH = Path("./BP/features/")
FEATURE_RULES_PATH = Path("./BP/feature_rules/")
CONFIG_DIR_PATH = Path("../../data/feature_generator/")
CACHE_PATH = Path("./data/feature_generator/cache/")
HASH_PATH = Path("./data/feature_generator/cachehash.txt")

FEATURES_PATH.mkdir(parents=True, exist_ok=True)
FEATURE_RULES_PATH.mkdir(parents=True, exist_ok=True)
CACHE_PATH.mkdir(parents=True, exist_ok=True)

def sanitize_filename(name: str) -> str:
    return name.replace(':', '_').replace('/', '_')

def generate_feature_file(name: str, content: dict):
    feature_path = FEATURES_PATH / f"{name}.json"
    
    # Thread-safe file writing
    feature_lock = get_file_lock(str(feature_path))
    with feature_lock:
        feature_path.parent.mkdir(parents=True, exist_ok=True)
        with feature_path.open('w') as feature_file:
            json.dump(content, feature_file, indent=2)

def generate_feature_rule_file(name: str, content: dict):
    feature_rule_path = FEATURE_RULES_PATH / f"{name}.json"
    
    # Thread-safe file writing
    rule_lock = get_file_lock(str(feature_rule_path))
    with rule_lock:
        feature_rule_path.parent.mkdir(parents=True, exist_ok=True)
        with feature_rule_path.open('w') as feature_rule_file:
            json.dump(content, feature_rule_file, indent=2)

def create_tree_feature(name: str, namespace: str, structures: list, on_blocks: list, block_check_block: str, biome_filter: dict, rule_distribution: dict, placement_pass: str, constraints: dict):
    # Generate the weighted random feature for selecting structures
    weighted_feature_name = f"{name}_weighted"
    weighted_feature_content = {
        "format_version": "1.20.30",
        "minecraft:weighted_random_feature": {
            "description": {
                "identifier": f"{namespace}:{weighted_feature_name}"
            },
            "features": []
        }
    }

    for index, structure in enumerate(structures, start=1):
        structure_name = structure["name"]
        scatter_offset = structure["scatter_offset"]
        weight = structure.get("weight", 1)

        sanitized_structure_name = sanitize_filename(structure_name)

        # Generate the structure feature
        structure_feature_content = {
            "format_version": "1.13.0",
            "minecraft:structure_template_feature": {
                "description": {
                    "identifier": f"{namespace}:{name}_structure_{index}"
                },
                "structure_name": structure_name,
                "adjustment_radius": 0,
                "facing_direction": "south",
                "constraints": constraints  # Always include constraints, even if empty
            }
        }
        
        generate_feature_file(f"{name}_structure_{index}", structure_feature_content)

        # Generate the scatter feature
        scatter_feature_content = {
            "format_version": "1.13.0",
            "minecraft:scatter_feature": {
                "description": {
                    "identifier": f"{namespace}:{name}_scatter_{index}"
                },
                "iterations": 1,
                "x": scatter_offset["x"],
                "y": scatter_offset["y"],
                "z": scatter_offset["z"],
                "places_feature": f"{namespace}:{name}_structure_{index}"
            }
        }
        generate_feature_file(f"{name}_scatter_{index}", scatter_feature_content)

        # Add the scatter feature to the weighted random feature
        weighted_feature_content["minecraft:weighted_random_feature"]["features"].append(
            [f"{namespace}:{name}_scatter_{index}", weight]
        )

    # Generate the weighted random feature file
    generate_feature_file(weighted_feature_name, weighted_feature_content)

    if on_blocks:
        # Use block_check_block from the config
        check_block = block_check_block

        # Generate the check block feature
        check_block_feature_content = {
            "format_version": "1.21.40",
            "minecraft:single_block_feature": {
                "description": {
                    "identifier": f"{namespace}:{name}_check_block"
                },
                "places_block": check_block,
                "enforce_placement_rules": False,
                "enforce_survivability_rules": False,
                "may_attach_to": {
                    "bottom": on_blocks
                },
                "may_replace": ["minecraft:air"]
            }
        }
        generate_feature_file(f"{name}_check_block", check_block_feature_content)

        # Generate the sequence feature
        sequence_feature_content = {
            "format_version": "1.13.0",
            "minecraft:sequence_feature": {
                "description": {
                    "identifier": f"{namespace}:{name}_sequence"
                },
                "features": [
                    f"{namespace}:{name}_check_block",
                    f"{namespace}:{weighted_feature_name}"
                ]
            }
        }
        generate_feature_file(f"{name}_sequence", sequence_feature_content)

        # Update the feature rule to use the sequence feature
        places_feature = f"{namespace}:{name}_sequence"
    else:
        # Update the feature rule to use the weighted random feature
        places_feature = f"{namespace}:{weighted_feature_name}"

    # Debug print to verify rule_distribution
    # print(f"Creating tree feature rule for {name} with distribution: {rule_distribution}")

    if rule_distribution:
        # Generate the feature rule
        feature_rule_content = {
            "format_version": "1.20.30",
            "minecraft:feature_rules": {
                "description": {
                    "identifier": f"{namespace}:{name}_rule",
                    "places_feature": places_feature
                },
                "conditions": {
                    "placement_pass": placement_pass,
                    "minecraft:biome_filter": biome_filter
                },
                "distribution": rule_distribution  # Directly use the rule_distribution from config
            }
        }
        generate_feature_rule_file(f"{name}_rule", feature_rule_content)
    else:
        print(f"No rule_distribution defined for {name}, skipping feature rule generation.")

def create_vegetation_patch_feature(name: str, namespace: str, blocks: list, biome_filter: dict, rule_distribution: dict, scatter_distribution: dict, placement_pass: str):
    if len(blocks) == 1:
        block = blocks[0]
        if "feature" in block:
            # Directly use the referenced feature
            places_feature = block["feature"]
        elif "single_block_feature" in block:
            # Use existing single_block_feature reference
            single_block_ref = block["single_block_feature"]
            places_feature = f"{namespace}:{single_block_ref}"
        else:
            block_name = block["name"]
            states = block.get("states", {})
            may_attach_to = block.get("may_attach_to", {})
            may_replace = block.get("may_replace", [])
            randomize_rotation = block.get("randomize_rotation", False)

            sanitized_block_name = sanitize_filename(block_name)

            # Generate the single block feature
            single_block_feature_content = {
                "format_version": "1.21.40",
                "minecraft:single_block_feature": {
                    "description": {
                        "identifier": f"{namespace}:{name}_block_1"
                    },
                    "places_block": block_name if not states else {
                        "name": block_name,
                        "states": states
                    },
                    "enforce_placement_rules": False,
                    "enforce_survivability_rules": False,
                    "may_attach_to": may_attach_to,
                    "may_replace": may_replace
                }
            }
            
            # Add randomize_rotation if specified
            if randomize_rotation:
                single_block_feature_content["minecraft:single_block_feature"]["randomize_rotation"] = randomize_rotation
            
            # Only add may_not_attach_to if it exists
            if "may_not_attach_to" in block:
                single_block_feature_content["minecraft:single_block_feature"]["may_not_attach_to"] = block["may_not_attach_to"]
                
            generate_feature_file(f"{name}_block_1", single_block_feature_content)
            places_feature = f"{namespace}:{name}_block_1"
    else:
        # Generate the weighted random feature for selecting single block features
        weighted_feature_name = f"{name}_weighted"
        weighted_feature_content = {
            "format_version": "1.20.30",
            "minecraft:weighted_random_feature": {
                "description": {
                    "identifier": f"{namespace}:{weighted_feature_name}"
                },
                "features": []
            }
        }

        for index, block in enumerate(blocks, start=1):
            if "feature" in block:
                # Add the referenced feature to weighted features
                weight = block.get("weight", 1)
                weighted_feature_content["minecraft:weighted_random_feature"]["features"].append(
                    [block["feature"], weight]
                )
            elif "single_block_feature" in block:
                # Reference existing single_block_feature
                single_block_ref = block["single_block_feature"]
                weight = block.get("weight", 1)
                weighted_feature_content["minecraft:weighted_random_feature"]["features"].append(
                    [f"{namespace}:{single_block_ref}", weight]
                )
            else:
                block_name = block["name"]
                states = block.get("states", {})
                weight = block.get("weight", 1)
                may_attach_to = block.get("may_attach_to", {})
                may_replace = block.get("may_replace", [])
                randomize_rotation = block.get("randomize_rotation", False)

                sanitized_block_name = sanitize_filename(block_name)

                # Generate the single block feature
                single_block_feature_content = {
                    "format_version": "1.21.40",
                    "minecraft:single_block_feature": {
                        "description": {
                            "identifier": f"{namespace}:{name}_block_{index}"
                        },
                        "places_block": block_name if not states else {
                            "name": block_name,
                            "states": states
                        },
                        "enforce_placement_rules": False,
                        "enforce_survivability_rules": False,
                        "may_attach_to": may_attach_to,
                        "may_replace": may_replace
                    }
                }
                
                # Add randomize_rotation if specified
                if randomize_rotation:
                    single_block_feature_content["minecraft:single_block_feature"]["randomize_rotation"] = randomize_rotation
                
                # Only add may_not_attach_to if it exists
                if "may_not_attach_to" in block:
                    single_block_feature_content["minecraft:single_block_feature"]["may_not_attach_to"] = block["may_not_attach_to"]

                generate_feature_file(f"{name}_block_{index}", single_block_feature_content)

                # Add the single block feature to the weighted random feature
                weighted_feature_content["minecraft:weighted_random_feature"]["features"].append(
                    [f"{namespace}:{name}_block_{index}", weight]
                )

        # Generate the weighted random feature file
        generate_feature_file(weighted_feature_name, weighted_feature_content)
        places_feature = f"{namespace}:{weighted_feature_name}"

    # Allow missing scatter_distribution fields:
   #  print("DEBUG scatter_distribution keys:", scatter_distribution.keys())
    if "iterations" not in scatter_distribution:
        scatter_distribution["iterations"] = 1
    if "x" not in scatter_distribution:
        scatter_distribution["x"] = 0
    if "y" not in scatter_distribution:
        scatter_distribution["y"] = 0
    if "z" not in scatter_distribution:
        scatter_distribution["z"] = 0

    # Generate the scatter feature for vegetation patches
    scatter_feature_name = f"{name}_scatter"
    scatter_feature_content = {
        "format_version": "1.13.0",
        "minecraft:scatter_feature": {
            "description": {
                "identifier": f"{namespace}:{scatter_feature_name}"
            },
            "places_feature": places_feature,
            "iterations": scatter_distribution["iterations"],
            "x": scatter_distribution["x"],
            "y": scatter_distribution["y"],
            "z": scatter_distribution["z"]
        }
    }
    generate_feature_file(scatter_feature_name, scatter_feature_content)

    # Debug print to verify scatter_distribution
    # print(f"Creating vegetation patch feature for {name} with scatter distribution: {scatter_distribution}")

    if rule_distribution:
        # Generate the feature rule - directly use rule_distribution
        feature_rule_content = {
            "format_version": "1.20.30",
            "minecraft:feature_rules": {
                "description": {
                    "identifier": f"{namespace}:{name}_rule",
                    "places_feature": f"{namespace}:{scatter_feature_name}",
                },
                "conditions": {
                    "placement_pass": placement_pass,
                    "minecraft:biome_filter": biome_filter
                },
                "distribution": rule_distribution  # Directly use the rule_distribution from config
            }
        }
        generate_feature_rule_file(f"{name}_rule", feature_rule_content)
    else:
        print(f"No rule_distribution defined for {name}, skipping feature rule generation.")

def create_sequence_vegetation_patch_feature(name: str, namespace: str, blocks: list, biome_filter: dict, rule_distribution: dict, scatter_distribution: dict, placement_pass: str):
    """
    Creates a sequence feature that runs multiple scatter features sequentially.
    Each block gets its own scatter feature, and they all run in sequence.
    """
    sequence_features = []
    
    for index, block in enumerate(blocks, start=1):
        block_feature_name = f"{name}_block_{index}"
        scatter_feature_name = f"{name}_scatter_{index}"
        
        # Create the single block feature for each block
        if "feature" in block:
            # Use the referenced feature directly
            places_feature = block["feature"]
        elif "single_block_feature" in block:
            # Use existing single_block_feature reference
            single_block_ref = block["single_block_feature"]
            places_feature = f"{namespace}:{single_block_ref}"
        else:
            block_name = block["name"]
            states = block.get("states", {})
            may_attach_to = block.get("may_attach_to", {})
            may_replace = block.get("may_replace", [])
            randomize_rotation = block.get("randomize_rotation", False)

            # Generate the single block feature
            single_block_feature_content = {
                "format_version": "1.21.40",
                "minecraft:single_block_feature": {
                    "description": {
                        "identifier": f"{namespace}:{block_feature_name}"
                    },
                    "places_block": block_name if not states else {
                        "name": block_name,
                        "states": states
                    },
                    "enforce_placement_rules": False,
                    "enforce_survivability_rules": False,
                    "may_attach_to": may_attach_to,
                    "may_replace": may_replace
                }
            }
            
            # Add randomize_rotation if specified
            if randomize_rotation:
                single_block_feature_content["minecraft:single_block_feature"]["randomize_rotation"] = randomize_rotation
            
            # Only add may_not_attach_to if it exists
            if "may_not_attach_to" in block:
                single_block_feature_content["minecraft:single_block_feature"]["may_not_attach_to"] = block["may_not_attach_to"]
                
            generate_feature_file(block_feature_name, single_block_feature_content)
            places_feature = f"{namespace}:{block_feature_name}"

        # Get scatter distribution for this block, or use the default
        block_scatter_distribution = block.get("scatter_distribution", scatter_distribution)
        
        # Allow missing scatter_distribution fields with defaults
        if "iterations" not in block_scatter_distribution:
            block_scatter_distribution["iterations"] = 1
        if "x" not in block_scatter_distribution:
            block_scatter_distribution["x"] = 0
        if "y" not in block_scatter_distribution:
            block_scatter_distribution["y"] = 0
        if "z" not in block_scatter_distribution:
            block_scatter_distribution["z"] = 0

        # Generate the scatter feature for this block
        scatter_feature_content = {
            "format_version": "1.13.0",
            "minecraft:scatter_feature": {
                "description": {
                    "identifier": f"{namespace}:{scatter_feature_name}"
                },
                "places_feature": places_feature,
                "iterations": block_scatter_distribution["iterations"],
                "x": block_scatter_distribution["x"],
                "y": block_scatter_distribution["y"],
                "z": block_scatter_distribution["z"]
            }
        }
        generate_feature_file(scatter_feature_name, scatter_feature_content)
        
        # Add this scatter feature to the sequence
        sequence_features.append(f"{namespace}:{scatter_feature_name}")

    # Generate the main sequence feature
    sequence_feature_name = f"{name}_sequence"
    sequence_feature_content = {
        "format_version": "1.13.0",
        "minecraft:sequence_feature": {
            "description": {
                "identifier": f"{namespace}:{sequence_feature_name}"
            },
            "features": sequence_features
        }
    }
    generate_feature_file(sequence_feature_name, sequence_feature_content)

    # Generate the feature rule if rule_distribution is provided
    if rule_distribution:
        feature_rule_content = {
            "format_version": "1.20.30",
            "minecraft:feature_rules": {
                "description": {
                    "identifier": f"{namespace}:{name}_rule",
                    "places_feature": f"{namespace}:{sequence_feature_name}",
                },
                "conditions": {
                    "placement_pass": placement_pass,
                    "minecraft:biome_filter": biome_filter
                },
                "distribution": rule_distribution
            }
        }
        generate_feature_rule_file(f"{name}_rule", feature_rule_content)
    else:
        print(f"No rule_distribution defined for {name}, skipping feature rule generation.")

def create_single_block_feature(name: str, namespace: str, block: dict):
    block_name = block["name"]
    states = block.get("states", {})
    may_attach_to = block.get("may_attach_to", {})
    randomize_rotation = block.get("randomize_rotation", False)

    feature_content = {
        "format_version": "1.21.40",
        "minecraft:single_block_feature": {
            "description": {
                "identifier": f"{namespace}:{name}"
            },
            "places_block": block_name if not states else {
                "name": block_name,
                "states": states
            },
            "enforce_placement_rules": False,
            "enforce_survivability_rules": False,
            "may_attach_to": may_attach_to
        }
    }
    
    # Add randomize_rotation if specified
    if randomize_rotation:
        feature_content["minecraft:single_block_feature"]["randomize_rotation"] = randomize_rotation
    
    # Only add may_not_attach_to if it exists in the block config
    if "may_not_attach_to" in block:
        feature_content["minecraft:single_block_feature"]["may_not_attach_to"] = block["may_not_attach_to"]

    generate_feature_file(name, feature_content)

def create_vine_feature(name: str, namespace: str, block_check_block: str, biome_filter: dict, rule_distribution: dict, scatter_distribution: dict, growing_plant_feature: dict, placement_pass: str, may_attach_to: dict = None):
    # Generate the block check feature
    check_block_feature_content = {
        "format_version": "1.21.40",
        "minecraft:single_block_feature": {
            "description": {
                "identifier": f"{namespace}:{name}_block_check"
            },
            "places_block": block_check_block,
            "enforce_placement_rules": True,
            "enforce_survivability_rules": True,
            "may_attach_to": may_attach_to if may_attach_to else {
                "top": [block_check_block]
            },
            "may_replace": ["minecraft:air"]
        }
    }
    generate_feature_file(f"{name}_block_check", check_block_feature_content)

    # Generate the growing plant feature
    growing_plant_feature_content = {
        "format_version": "1.13.0",
        "minecraft:growing_plant_feature": {
            "description": {
                "identifier": f"{namespace}:{name}_growing_plant"
            },
            **growing_plant_feature
        }
    }
    generate_feature_file(f"{name}_growing_plant", growing_plant_feature_content)

    # Generate the sequence feature
    sequence_feature_content = {
        "format_version": "1.13.0",
        "minecraft:aggregate_feature": {
            "description": {
                "identifier": f"{namespace}:{name}_sequence"
            },
            "early_out": "first_failure",
            "features": [
                f"{namespace}:{name}_block_check",
                f"{namespace}:{name}_growing_plant"
            ]
        }
    }
    generate_feature_file(f"{name}_sequence", sequence_feature_content)

    # Generate the scatter feature
    scatter_feature_content = {
        "format_version": "1.20.30",
        "minecraft:scatter_feature": {
            "description": {
                "identifier": f"{namespace}:{name}_scatter"
            },
            "iterations": scatter_distribution["iterations"],
            "x": scatter_distribution["x"],
            "y": scatter_distribution["y"],
            "z": scatter_distribution["z"],
            "places_feature": f"{namespace}:{name}_sequence"
        }
    }
    generate_feature_file(f"{name}_scatter", scatter_feature_content)

    if rule_distribution:
        # Generate the feature rule
        feature_rule_content = {
            "format_version": "1.20.30",
            "minecraft:feature_rules": {
                "description": {
                    "identifier": f"{namespace}:{name}_rule",
                    "places_feature": f"{namespace}:{name}_scatter"
                },
                "conditions": {
                    "placement_pass": placement_pass,
                    "minecraft:biome_filter": biome_filter
                },
                "distribution": rule_distribution
            }
        }
        generate_feature_rule_file(f"{name}_rule", feature_rule_content)
    else:
        print(f"No rule_distribution defined for {name}, skipping feature rule generation.")

def create_biome_patch_feature(name: str, 
                               namespace: str, 
                               blocks: list,  # Changed from block: dict to blocks: list
                               biome_filter: dict, 
                               rule_distribution: dict, 
                               size: int, 
                               chance: float,
                               y_expression: str = None,  # Add y_expression parameter
                               placement_pass: str = "first_pass"):  # Add placement_pass parameter

    # --- A) Generate stable random offsets for this patch ---
    # Seed the RNG with the name so that the offset is always
    # the same for each unique 'name' across script runs.
    random.seed(name)  
    offset_x = random.randint(0, 999999)
    offset_z = random.randint(0, 999999)

    # Determine the places_feature based on number of blocks
    if len(blocks) == 1:
        block = blocks[0]
        if "feature" in block:
            # Directly use the referenced feature
            places_feature = block["feature"]
        elif "single_block_feature" in block:
            # Use existing single_block_feature reference
            single_block_ref = block["single_block_feature"]
            places_feature = f"{namespace}:{single_block_ref}"
        else:
            block_name = block["name"]
            states = block.get("states", {})
            may_attach_to = block.get("may_attach_to", {})
            may_replace = block.get("may_replace", ["minecraft:air"])
            randomize_rotation = block.get("randomize_rotation", False)

            # Generate the single block feature
            place_feature_content = {
                "format_version": "1.21.40",
                "minecraft:single_block_feature": {
                    "description": {
                        "identifier": f"{namespace}:biomes/place_{name}"
                    },
                    "places_block": block_name if not states else {
                        "name": block_name,
                        "states": states
                    },
                    "enforce_placement_rules": False,
                    "enforce_survivability_rules": False,
                    "may_replace": may_replace,
                    "may_attach_to": may_attach_to
                }
            }
            
            # Add randomize_rotation if specified
            if randomize_rotation:
                place_feature_content["minecraft:single_block_feature"]["randomize_rotation"] = randomize_rotation
            
            # Only add may_not_attach_to if it exists
            if "may_not_attach_to" in block:
                place_feature_content["minecraft:single_block_feature"]["may_not_attach_to"] = block["may_not_attach_to"]

            generate_feature_file(f"biomes/place_{name}", place_feature_content)
            places_feature = f"{namespace}:biomes/place_{name}"
    else:
        # Generate the weighted random feature for selecting single block features
        weighted_feature_name = f"biomes/place_{name}_weighted"
        weighted_feature_content = {
            "format_version": "1.20.30",
            "minecraft:weighted_random_feature": {
                "description": {
                    "identifier": f"{namespace}:{weighted_feature_name}"
                },
                "features": []
            }
        }

        for index, block in enumerate(blocks, start=1):
            if "feature" in block:
                # Add the referenced feature to weighted features
                weight = block.get("weight", 1)
                weighted_feature_content["minecraft:weighted_random_feature"]["features"].append(
                    [block["feature"], weight]
                )
            elif "single_block_feature" in block:
                # Reference existing single_block_feature
                single_block_ref = block["single_block_feature"]
                weight = block.get("weight", 1)
                weighted_feature_content["minecraft:weighted_random_feature"]["features"].append(
                    [f"{namespace}:{single_block_ref}", weight]
                )
            else:
                block_name = block["name"]
                states = block.get("states", {})
                weight = block.get("weight", 1)
                may_attach_to = block.get("may_attach_to", {})
                may_replace = block.get("may_replace", ["minecraft:air"])
                randomize_rotation = block.get("randomize_rotation", False)

                # Generate the single block feature
                place_feature_content = {
                    "format_version": "1.21.40",
                    "minecraft:single_block_feature": {
                        "description": {
                            "identifier": f"{namespace}:biomes/place_{name}_{index}"
                        },
                        "places_block": block_name if not states else {
                            "name": block_name,
                            "states": states
                        },
                        "enforce_placement_rules": False,
                        "enforce_survivability_rules": False,
                        "may_replace": may_replace,
                        "may_attach_to": may_attach_to
                    }
                }
                
                # Add randomize_rotation if specified
                if randomize_rotation:
                    place_feature_content["minecraft:single_block_feature"]["randomize_rotation"] = randomize_rotation
                
                # Only add may_not_attach_to if it exists
                if "may_not_attach_to" in block:
                    place_feature_content["minecraft:single_block_feature"]["may_not_attach_to"] = block["may_not_attach_to"]

                generate_feature_file(f"biomes/place_{name}_{index}", place_feature_content)

                # Add the single block feature to the weighted random feature
                weighted_feature_content["minecraft:weighted_random_feature"]["features"].append(
                    [f"{namespace}:biomes/place_{name}_{index}", weight]
                )

        # Generate the weighted random feature file
        generate_feature_file(weighted_feature_name, weighted_feature_content)
        places_feature = f"{namespace}:{weighted_feature_name}"

    # 2) The "pick" feature
    # For 100% coverage (chance >= 1.0), always place, otherwise use Voronoi-based chance
    if chance >= 1.0:
        iterations_expr = "1"  # Always place for 100% coverage
    else:
        iterations_expr = f"((t.biome_idx < {int(chance * 4)}) ? 1 : 0)"  # Voronoi-based placement
    
    pick_feature_content = {
        "format_version": "1.20.30",
        "minecraft:scatter_feature": {
            "description": {
                "identifier": f"{namespace}:biomes/pick_{name}"
            },
            "places_feature": places_feature,
            "iterations": iterations_expr,
            "x": 0,
            "y": 0,
            "z": 0
        }
    }
    generate_feature_file(f"biomes/pick_{name}", pick_feature_content)

    # 3) The "det" (determinant) feature
    #    Use 'size' as noise scale. Insert your random offsets into the code.
    scale = size
    
    # For 100% coverage, use simplified iteration logic, otherwise use full Voronoi
    if chance >= 1.0:
        # Simplified logic for 100% coverage - just set variables and return 1
        iterations_expr = (
            "t.r = 0.5;"  # Set a default value for any potential uses
            "t.biome_idx = 2;"  # Set to middle value (will pass the >= 1.0 check in pick)
            "return 1;"
        )
    else:
        # Full Voronoi logic for partial coverage
        iterations_expr = (
            # --- B) Insert offset_x, offset_z into the noise calls ---
            f"v.o = q.noise((v.originx + {offset_x})/{scale}, (v.originz + {offset_z})/{scale})*0.25;"
            f"v.px = (v.originx + {offset_x})/{(scale*2)} + v.o;"
            f"v.pz = (v.originz + {offset_z})/{(scale*2)} + v.o;"

            "t.r = 0;"
            "v.n1 = 999;"
            "v.n2 = 999;"
            "v.i = 0;"
            "loop(9,{"
            "    v.x = math.mod(v.i,3) - 1;"
            "    v.z = math.floor(v.i/3) - 1;"
            "    v.p2x = math.floor(v.px) + v.x;"
            "    v.p2z = math.floor(v.pz) + v.z;"
            "    v.rx = 0;"
            "    v.rz = 0;"
            "    v.p3x = math.mod(v.p2x*0.1031,1);"
            "    v.p3y = math.mod(v.p2z*0.1030,1);"
            "    v.p3z = math.mod(v.p2x*0.0973,1);"
            "    v.p3d = v.p3x*(v.p3y + 33.33) + v.p3y*(v.p3z + 33.33) + v.p3z*(v.p3x + 33.33);"
            "    v.p3x = v.p3x + v.p3d;"
            "    v.p3y = v.p3y + v.p3d;"
            "    v.p3z = v.p3z + v.p3d;"
            "    v.rx = math.mod((v.p3x + v.p3y)*v.p3z,1);"
            "    v.rz = math.mod((v.p3x + v.p3z)*v.p3y,1);"
            "    v.d4x = v.p2x + v.rx - v.px;"
            "    v.d4z = v.p2z + v.rz - v.pz;"
            "    v.d2 = v.d4x*v.d4x + v.d4z*v.d4z;"
            "    (v.d2 < v.n1) ? {"
            "        v.n2 = v.n1;"
            "        v.n1 = v.d2;"
            "        t.r = v.rx;"
            "    } : {"
            "        (v.d2 < v.n2) ? {"
            "            v.n2 = v.d2;"
            "        };"
            "    };"
            "    v.i = v.i + 1;"
            "});"
            "t.d = math.abs(math.sqrt(v.n2) - math.sqrt(v.n1));"
            "t.biome_idx = math.floor(t.r*4);"
            "return 1;"
        )
    
    det_feature_content = {
        "format_version": "1.13.0",
        "minecraft:scatter_feature": {
            "description": {
                "identifier": f"{namespace}:biomes/det_{name}"
            },
            "places_feature": f"{namespace}:biomes/pick_{name}",
            "iterations": iterations_expr,
            "x": 0,
            "y": 0,
            "z": 0
        }
    }
    generate_feature_file(f"biomes/det_{name}", det_feature_content)

    # 4) The feature rule
    feature_rule_content = {
        "format_version": "1.19.50",
        "minecraft:feature_rules": {
            "description": {
                "identifier": f"{namespace}:{name}_biome",
                "places_feature": f"{namespace}:biomes/det_{name}"
            },
            "conditions": {
                "placement_pass": placement_pass,
                "minecraft:biome_filter": biome_filter
            },
            "distribution": {
                "iterations": 256,
                "x": {
                    "distribution": "fixed_grid",
                    "extent": [0, 15]
                },
                "y": y_expression if y_expression else "q.heightmap(v.worldx, v.worldz) - 1",
                "z": {
                    "distribution": "fixed_grid",
                    "extent": [0, 15]
                }
            }
        }
    }
    generate_feature_rule_file(f"biomes/{name}_biome", feature_rule_content)

def get_config_hash(config: dict) -> bytes:
    return hashlib.md5(json.dumps(config, sort_keys=True).encode()).digest()

def process_single_feature(feature_item, namespace):
    """Process a single feature - thread-safe wrapper."""
    feature_index, feature = feature_item
    thread_id = threading.current_thread().ident
    
    try:
        name = feature["name"]
        feature_type = feature["type"]
        
        print(f"[Thread {thread_id}] Processing feature: {name} (type: {feature_type})")
        
        # Create thread-local random instance for biome patches
        if feature_type == "biome_patch":
            local_random = random.Random()
            local_random.seed(name)  # Seed with feature name for consistency
        
        structures = feature.get("structures", [])
        blocks = feature.get("blocks", [])
        biome_filter = feature.get("biome_filter", [])
        on_blocks = feature.get("on_blocks", [])
        
        # Get distribution with fallback to "distribution" field
        rule_distribution = feature.get("rule_distribution") or feature.get("distribution", None)
        scatter_distribution = feature.get("scatter_distribution", {})
        block_check_block = feature.get("block_check_block", "minecraft:air")
        placement_pass = feature.get("pass", "surface_pass")
        intersect_blocks = feature.get("intersect_blocks", [])
        constraints = feature.get("constraints", {})

        if feature_type == "custom_tree":
            create_tree_feature(name, namespace, structures, on_blocks, block_check_block, biome_filter, rule_distribution, placement_pass, constraints)
        elif feature_type == "vegetation_patch":
            create_vegetation_patch_feature(name, namespace, blocks, biome_filter, rule_distribution, scatter_distribution, placement_pass)
        elif feature_type == "sequence_vegetation_patch":
            create_sequence_vegetation_patch_feature(name, namespace, blocks, biome_filter, rule_distribution, scatter_distribution, placement_pass)
        elif feature_type == "single_block":
            block = feature["block"]
            create_single_block_feature(name, namespace, block)
        elif feature_type == "single_block_feature":
            if "block" not in feature:
                print(f"[Thread {thread_id}] Warning: single_block_feature {name} missing block configuration")
                return False
            create_single_block_feature(name, namespace, feature["block"])
        elif feature_type == "vine":
            may_attach_to = feature.get("may_attach_to", None)
            create_vine_feature(name, namespace, block_check_block, biome_filter, rule_distribution, scatter_distribution, feature["growing_plant_feature"], placement_pass, may_attach_to)
        elif feature_type == "biome_patch":
            size = feature.get("size", 256)
            chance = feature.get("chance", 2)
            # Support both 'block' (single) and 'blocks' (array) for backward compatibility
            blocks = feature.get("blocks", [feature.get("block", {})] if feature.get("block") else [])
            y_expression = feature.get("y", None)
            create_biome_patch_feature_threaded(name, namespace, blocks, biome_filter, rule_distribution, size, chance, y_expression, local_random, placement_pass)
        else:
            print(f"[Thread {thread_id}] Warning: Unknown feature type {feature_type} for feature {name}")
            return False
            
        print(f"[Thread {thread_id}] Successfully processed feature: {name}")
        return True
        
    except Exception as e:
        print(f"[Thread {thread_id}] ERROR - Error processing feature {feature.get('name', 'unknown')}: {e}")
        return False

def create_biome_patch_feature_threaded(name: str, 
                                       namespace: str, 
                                       blocks: list,
                                       biome_filter: dict, 
                                       rule_distribution: dict, 
                                       size: int, 
                                       chance: float,
                                       y_expression: str = None,
                                       local_random = None,
                                       placement_pass: str = "first_pass"):
    """Thread-safe version of create_biome_patch_feature."""
    
    # Use the passed random instance instead of global random
    if local_random is None:
        local_random = random.Random()
        local_random.seed(name)
    
    # Generate stable random offsets for this patch
    offset_x = local_random.randint(0, 999999)
    offset_z = local_random.randint(0, 999999)

    # Determine the places_feature based on number of blocks
    if len(blocks) == 1:
        block = blocks[0]
        if "feature" in block:
            places_feature = block["feature"]
        elif "single_block_feature" in block:
            single_block_ref = block["single_block_feature"]
            places_feature = f"{namespace}:{single_block_ref}"
        else:
            block_name = block["name"]
            states = block.get("states", {})
            may_attach_to = block.get("may_attach_to", {})
            may_replace = block.get("may_replace", ["minecraft:air"])
            randomize_rotation = block.get("randomize_rotation", False)

            place_feature_content = {
                "format_version": "1.21.40",
                "minecraft:single_block_feature": {
                    "description": {
                        "identifier": f"{namespace}:biomes/place_{name}"
                    },
                    "places_block": block_name if not states else {
                        "name": block_name,
                        "states": states
                    },
                    "enforce_placement_rules": False,
                    "enforce_survivability_rules": False,
                    "may_replace": may_replace,
                    "may_attach_to": may_attach_to
                }
            }
            
            # Add randomize_rotation if specified
            if randomize_rotation:
                place_feature_content["minecraft:single_block_feature"]["randomize_rotation"] = randomize_rotation
            
            if "may_not_attach_to" in block:
                place_feature_content["minecraft:single_block_feature"]["may_not_attach_to"] = block["may_not_attach_to"]

            generate_feature_file(f"biomes/place_{name}", place_feature_content)
            places_feature = f"{namespace}:biomes/place_{name}"
    else:
        # Generate the weighted random feature for selecting single block features
        weighted_feature_name = f"biomes/place_{name}_weighted"
        weighted_feature_content = {
            "format_version": "1.20.30",
            "minecraft:weighted_random_feature": {
                "description": {
                    "identifier": f"{namespace}:{weighted_feature_name}"
                },
                "features": []
            }
        }

        for index, block in enumerate(blocks, start=1):
            if "feature" in block:
                weight = block.get("weight", 1)
                weighted_feature_content["minecraft:weighted_random_feature"]["features"].append(
                    [block["feature"], weight]
                )
            elif "single_block_feature" in block:
                single_block_ref = block["single_block_feature"]
                weight = block.get("weight", 1)
                weighted_feature_content["minecraft:weighted_random_feature"]["features"].append(
                    [f"{namespace}:{single_block_ref}", weight]
                )
            else:
                block_name = block["name"]
                states = block.get("states", {})
                weight = block.get("weight", 1)
                may_attach_to = block.get("may_attach_to", {})
                may_replace = block.get("may_replace", ["minecraft:air"])
                randomize_rotation = block.get("randomize_rotation", False)

                place_feature_content = {
                    "format_version": "1.21.40",
                    "minecraft:single_block_feature": {
                        "description": {
                            "identifier": f"{namespace}:biomes/place_{name}_{index}"
                        },
                        "places_block": block_name if not states else {
                            "name": block_name,
                            "states": states
                        },
                        "enforce_placement_rules": False,
                        "enforce_survivability_rules": False,
                        "may_replace": may_replace,
                        "may_attach_to": may_attach_to
                    }
                }
                
                # Add randomize_rotation if specified
                if randomize_rotation:
                    place_feature_content["minecraft:single_block_feature"]["randomize_rotation"] = randomize_rotation
                
                if "may_not_attach_to" in block:
                    place_feature_content["minecraft:single_block_feature"]["may_not_attach_to"] = block["may_not_attach_to"]

                generate_feature_file(f"biomes/place_{name}_{index}", place_feature_content)

                weighted_feature_content["minecraft:weighted_random_feature"]["features"].append(
                    [f"{namespace}:biomes/place_{name}_{index}", weight]
                )

        generate_feature_file(weighted_feature_name, weighted_feature_content)
        places_feature = f"{namespace}:{weighted_feature_name}"

    # Generate pick feature
    # For 100% coverage (chance >= 1.0), always place, otherwise use Voronoi-based chance
    if chance >= 1.0:
        iterations_expr = "1"  # Always place for 100% coverage
    else:
        iterations_expr = f"((t.biome_idx < {int(chance * 4)}) ? 1 : 0)"  # Voronoi-based placement
    
    pick_feature_content = {
        "format_version": "1.20.30",
        "minecraft:scatter_feature": {
            "description": {
                "identifier": f"{namespace}:biomes/pick_{name}"
            },
            "places_feature": places_feature,
            "iterations": iterations_expr,
            "x": 0,
            "y": 0,
            "z": 0
        }
    }
    generate_feature_file(f"biomes/pick_{name}", pick_feature_content)

    # Generate det feature with the calculated offsets
    scale = size
    
    # For 100% coverage, use simplified iteration logic, otherwise use full Voronoi
    if chance >= 1.0:
        # Simplified logic for 100% coverage - just set variables and return 1
        iterations_expr = (
            "t.r = 0.5;"  # Set a default value for any potential uses
            "t.biome_idx = 2;"  # Set to middle value (will pass the >= 1.0 check in pick)
            "return 1;"
        )
    else:
        # Full Voronoi logic for partial coverage
        iterations_expr = (
            f"v.o = q.noise((v.originx + {offset_x})/{scale}, (v.originz + {offset_z})/{scale})*0.25;"
            f"v.px = (v.originx + {offset_x})/{(scale*2)} + v.o;"
            f"v.pz = (v.originz + {offset_z})/{(scale*2)} + v.o;"

            "t.r = 0;"
            "v.n1 = 999;"
            "v.n2 = 999;"
            "v.i = 0;"
            "loop(9,{"
            "    v.x = math.mod(v.i,3) - 1;"
            "    v.z = math.floor(v.i/3) - 1;"
            "    v.p2x = math.floor(v.px) + v.x;"
            "    v.p2z = math.floor(v.pz) + v.z;"
            "    v.rx = 0;"
            "    v.rz = 0;"
            "    v.p3x = math.mod(v.p2x*0.1031,1);"
            "    v.p3y = math.mod(v.p2z*0.1030,1);"
            "    v.p3z = math.mod(v.p2x*0.0973,1);"
            "    v.p3d = v.p3x*(v.p3y + 33.33) + v.p3y*(v.p3z + 33.33) + v.p3z*(v.p3x + 33.33);"
            "    v.p3x = v.p3x + v.p3d;"
            "    v.p3y = v.p3y + v.p3d;"
            "    v.p3z = v.p3z + v.p3d;"
            "    v.rx = math.mod((v.p3x + v.p3y)*v.p3z,1);"
            "    v.rz = math.mod((v.p3x + v.p3z)*v.p3y,1);"
            "    v.d4x = v.p2x + v.rx - v.px;"
            "    v.d4z = v.p2z + v.rz - v.pz;"
            "    v.d2 = v.d4x*v.d4x + v.d4z*v.d4z;"
            "    (v.d2 < v.n1) ? {"
            "        v.n2 = v.n1;"
            "        v.n1 = v.d2;"
            "        t.r = v.rx;"
            "    } : {"
            "        (v.d2 < v.n2) ? {"
            "            v.n2 = v.d2;"
            "        };"
            "    };"
            "    v.i = v.i + 1;"
            "});"
            "t.d = math.abs(math.sqrt(v.n2) - math.sqrt(v.n1));"
            "t.biome_idx = math.floor(t.r*4);"
            "return 1;"
        )
    
    det_feature_content = {
        "format_version": "1.13.0",
        "minecraft:scatter_feature": {
            "description": {
                "identifier": f"{namespace}:biomes/det_{name}"
            },
            "places_feature": f"{namespace}:biomes/pick_{name}",
            "iterations": iterations_expr,
            "x": 0,
            "y": 0,
            "z": 0
        }
    }
    generate_feature_file(f"biomes/det_{name}", det_feature_content)

    # Generate feature rule
    feature_rule_content = {
        "format_version": "1.19.50",
        "minecraft:feature_rules": {
            "description": {
                "identifier": f"{namespace}:{name}_biome",
                "places_feature": f"{namespace}:biomes/det_{name}"
            },
            "conditions": {
                "placement_pass": placement_pass,
                "minecraft:biome_filter": biome_filter
            },
            "distribution": {
                "iterations": 256,
                "x": {
                    "distribution": "fixed_grid",
                    "extent": [0, 15]
                },
                "y": y_expression if y_expression else "q.heightmap(v.worldx, v.worldz) - 1",
                "z": {
                    "distribution": "fixed_grid",
                    "extent": [0, 15]
                }
            }
        }
    }
    generate_feature_rule_file(f"biomes/{name}_biome", feature_rule_content)

def process_all_features_threaded(combined_config, max_workers=None):
    """Process all features using multithreading."""
    features_list = combined_config["features"]
    namespace = combined_config["namespace"]
    
    if not features_list:
        print("No features found to process.")
        return
        
    print(f"Found {len(features_list)} features to process")
    
    # Use ThreadPoolExecutor for parallel processing
    if max_workers is None:
        max_workers = min(8, len(features_list) + 2)  # Conservative for file I/O
    
    print(f"Using {max_workers} threads for feature processing")
    
    # Create list of (index, feature) tuples
    feature_items = list(enumerate(features_list))
    
    successful_count = 0
    failed_count = 0
    
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        # Submit all feature processing tasks
        future_to_feature = {
            executor.submit(process_single_feature, feature_item, namespace): feature_item[1]["name"]
            for feature_item in feature_items
        }
        
        # Process completed tasks as they finish
        for future in as_completed(future_to_feature):
            feature_name = future_to_feature[future]
            try:
                success = future.result()
                if success:
                    successful_count += 1
                    print(f"[SUCCESS] Completed feature: {feature_name}")
                else:
                    failed_count += 1
                    print(f"[FAILED] Failed feature: {feature_name}")
            except Exception as e:
                failed_count += 1
                print(f"[ERROR] Exception processing {feature_name}: {e}")
    
    print(f"Feature processing complete: {successful_count} successful, {failed_count} failed")

def main():
    config_files = list(CONFIG_DIR_PATH.glob("*.json"))
    combined_config = {"namespace": "", "features": []}

    for config_file in config_files:
        with config_file.open('r') as file:
            config = json.load(file)
            if not combined_config["namespace"]:
                combined_config["namespace"] = config["namespace"]
            combined_config["features"].extend(config["features"])

    namespace = combined_config["namespace"]

    config_hash = get_config_hash(combined_config)
    if HASH_PATH.exists() and HASH_PATH.read_bytes() == config_hash:
        print("INFO - Config unchanged, using cached feature files...")
        shutil.copytree(CACHE_PATH, FEATURES_PATH, dirs_exist_ok=True)
        shutil.copytree(CACHE_PATH, FEATURE_RULES_PATH, dirs_exist_ok=True)
        return

    # Check if user wants to control thread count via environment variable
    max_workers = None
    if "FEATURE_GENERATOR_THREADS" in os.environ:
        try:
            max_workers = int(os.environ["FEATURE_GENERATOR_THREADS"])
            print(f"Using {max_workers} threads (from FEATURE_GENERATOR_THREADS)")
        except ValueError:
            print("Invalid FEATURE_GENERATOR_THREADS value, using default thread count")

    # Process all features using multithreading
    process_all_features_threaded(combined_config, max_workers)

    # After generation:
    shutil.copytree(FEATURES_PATH, CACHE_PATH, dirs_exist_ok=True)
    shutil.copytree(FEATURE_RULES_PATH, CACHE_PATH, dirs_exist_ok=True)
    with HASH_PATH.open('wb') as f:
        f.write(config_hash)

if __name__ == "__main__":
    main()
