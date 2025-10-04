import amulet
from amulet import Block
from amulet.api.selection import SelectionBox, SelectionGroup
from amulet.api.entity import Entity
from amulet.api.errors import LoaderNoneMatched, ChunkLoadError

import amulet_nbt
from amulet_nbt import CompoundTag, ListTag, StringTag, FloatTag, ByteTag

import sys
import json
from pathlib import Path
import shutil
import os
import re
import numpy

from watcher import *

import pydantic
from typing import Tuple, Dict, List, Optional, Union


class SnapConfig(pydantic.BaseModel):
    surface: str
    range: int
class BlockCheckConfig(pydantic.BaseModel):
    on_blocks: List[str]
class SpawnRules(pydantic.BaseModel):
    include_biomes: List[str]
    exclude_biomes: Optional[List[str]] = None  # Optional exclude_biomes
    chance: float
    floor_height: int
    y: Optional[Union[int, List[int]]] = None
    block_check: Optional[BlockCheckConfig] = None  # Optional block check
    snap: Optional[SnapConfig] = None  # New snap parameter
    heightmap_base: Optional[int] = 63  # New heightmap_base parameter

class RoomGrid(pydantic.BaseModel):
    level: int  # Added level to support multiple room grids
    grid: List[List[str]]
    start_offset: Optional[Tuple[int, int, int]] = [0, 0, 0]
    gutter_width: Optional[int] = 0
    room_size: Optional[int] = 16

class StructureConfig(pydantic.BaseModel):
    from_: Tuple[int, int, int] = pydantic.Field(alias="from")
    to: Tuple[int, int, int]
    linked_level: Optional[int] = None
    room_grid: Optional[List[RoomGrid]] = None  # List to support multiple grids for different levels
    world_gen: Optional[bool] = None
    spawn_rules: Optional[SpawnRules] = None
    replace: Optional[List[Tuple[str, str]]] = None  # Add replace field

class ReplaceConfig(pydantic.BaseModel):
    class Config:
        arbitrary_types_allowed = True
    from_: Block
    to: Block
    conditional_properties: set[str] = pydantic.Field(default_factory=set)

class Config(pydantic.BaseModel):
    world_dir: Path
    export_dir: Path
    structures: Dict[str, StructureConfig]
    entities: Dict[str, str]
    replace: List[ReplaceConfig]
    world_gen: bool = False  # Global world_gen
    identifier_prefix: str = "cc"  # New identifier prefix

    @pydantic.validator('world_dir', 'export_dir')
    def path_expand_vars(cls, value: str):
        return Path(os.path.expandvars(value))

    @pydantic.validator('replace', pre=True)
    def replace_blocks(cls, value: List[Tuple[str, str]]):
        out = list()
        for (from_block_str, to_block_str) in value:
            # Parse block string with potential states
            from_block = parse_block_string(from_block_str)
            to_block = parse_block_string(to_block_str)
            
            # Store properties that need matching
            conditional_properties = set(from_block.properties.keys())
            out.append(ReplaceConfig(from_=from_block, to=to_block, conditional_properties=conditional_properties))
        return out

    def get_replace_configs(self, structure_name: str) -> List[ReplaceConfig]:
        # Preserve all rules; structure-specific rules should take precedence by order
        result: List[ReplaceConfig] = []

        # 1) Structure-specific first (so they match before globals when scanning)
        if self.structures[structure_name].replace:
            result.extend(self.replace_blocks(self.structures[structure_name].replace))

        # 2) Then global rules
        if self.replace:
            result.extend(self.replace)

        # Do not collapse by base_name: different state-specific rules must coexist
        # Optionally, drop exact duplicates (same from namespace/name/properties)
        seen = set()
        unique: List[ReplaceConfig] = []
        for rc in result:
            # Build a conservative dedupe key that includes namespace, base_name, and explicit from_ properties
            try:
                props_key = tuple(sorted((k, getattr(v, "py", lambda: getattr(v, "value", str(v)))()) for k, v in rc.from_.properties.items()))
            except Exception:
                # Fallback: string representation if tag access fails
                props_key = tuple(sorted((k, str(v)) for k, v in rc.from_.properties.items()))
            key = (rc.from_.namespace, rc.from_.base_name, props_key)
            if key in seen:
                continue
            seen.add(key)
            unique.append(rc)

        return unique


def parse_block_string(block_str: str) -> Block:
    """
    Parse a block string that may contain block states.
    Format: namespace:block_id[property1=value1,property2=value2]
    Returns a Block object.
    """
    # Default values
    namespace = "minecraft"
    block_id = ""
    properties = {}
    
    # Match for block with states like: namespace:block_id[prop1=val1,prop2=val2]
    match = re.match(r'^(?:([^:]+):)?([^[\]]+)(?:\[([^\]]+)\])?$', block_str)
    if match:
        if match.group(1):  # Namespace exists
            namespace = match.group(1)
        block_id = match.group(2)
        
        # Parse properties if they exist
        if match.group(3):
            props_str = match.group(3)
            for prop in props_str.split(','):
                key, value = prop.split('=')
                key = key.strip()
                value = value.strip()
                
                # Handle different value types (bool, int, string)
                if value.lower() == 'true':
                    properties[key] = ByteTag(1)
                elif value.lower() == 'false':
                    properties[key] = ByteTag(0)
                elif value.isdigit():
                    # Use IntTag for numeric values
                    properties[key] = amulet_nbt.IntTag(int(value))
                else:
                    # Default to StringTag for other values
                    properties[key] = StringTag(value)
    else:
        # Fallback to basic parsing for simple blocks
        if ':' in block_str:
            namespace, block_id = block_str.split(':', 1)
        else:
            block_id = block_str
            
    # Create and return the Block object
    return Block(namespace, block_id, properties)


CONFIG_PATH = Path("../../data/structure_convert/config.json")
with CONFIG_PATH.open('r') as f:
    config: dict = json.load(f)
    if len(sys.argv) > 1:
        config.update(json.loads(sys.argv[1]))
    CONFIG = Config(**config)
    print(CONFIG)

CACHE_PATH = Path("./data/structure_convert/cache/")
CACHED_HASH_PATH = Path("./data/structure_convert/cachehash.txt")
STRUCTURE_PATH = Path("../../data/structure_convert/empty.mcstructure")
WORLD_GEN_TEMPLATE_PATH = Path("./BP/features/")

CACHE_PATH.mkdir(parents=True, exist_ok=True)
WORLD_GEN_TEMPLATE_PATH.mkdir(parents=True, exist_ok=True)

RE_ENTITY_IDENTIFIER = re.compile(r"^(?:(\w+):)?(\w+)(?:\[(\w*)\])?$")
ENTITY_NBT = {name: amulet_nbt.from_snbt(snbt) for name, snbt in CONFIG.entities.items()}

current_hash = get_base64_dir(CONFIG)
if CACHED_HASH_PATH.exists():
    old_hash = CACHED_HASH_PATH.read_bytes()
else:
    old_hash = None

if current_hash == old_hash:
    print(f'INFO - Config and world are unmodified, using cached values...')
    shutil.copytree(CACHE_PATH, CONFIG.export_dir, dirs_exist_ok=True)
    exit()

try:
    world = amulet.load_level(CONFIG.world_dir)
except LoaderNoneMatched:
    print("WARN - World not found, skipping...")
    exit()
else:
    empty_dir(CACHE_PATH)

universal_air = Block("universal_minecraft", "air")
universal_void = Block("universal_minecraft", "structure_void", {"type": StringTag("void")})

FEATURE_RULES_PATH = Path("./BP/feature_rules/")
FEATURE_RULES_PATH.mkdir(parents=True, exist_ok=True)


def create_feature_rules(structure_name: str, spawn_rules: SpawnRules, feature_type: str):
    include_biomes = spawn_rules.include_biomes
    exclude_biomes = spawn_rules.exclude_biomes or []
    chance = spawn_rules.chance
    floor_height = spawn_rules.floor_height
    y_value = spawn_rules.y
    heightmap_base = spawn_rules.heightmap_base or 63  # Use heightmap_base from spawn_rules

    biome_filter = {
        "any_of": [{"test": "has_biome_tag", "operator": "==", "value": biome} for biome in include_biomes],
        "none_of": [{"test": "has_biome_tag", "operator": "==", "value": biome} for biome in exclude_biomes],
    }

    # First handle y_value calculation regardless of other features
    if isinstance(y_value, list) and len(y_value) == 2:
        y_formula = {"distribution": "uniform", "extent": y_value}
    elif y_value is not None:
        y_formula = str(y_value)  # Use the exact y value if specified
    else:
        # Only use heightmap formula if no y value is specified
            y_formula = f"{y_value} - {floor_height}" if y_value is not None else (
                "((Math.pow(q.heightmap(v.originx, v.originz) - q.heightmap(v.originx, v.originz), 2) + "
                "Math.pow(q.heightmap(v.originx - 16, v.originz - 16) - q.heightmap(v.originx, v.originz), 2) + "
                "Math.pow(q.heightmap(v.originx - 16, v.originz + 16) - q.heightmap(v.originx, v.originz), 2) + "
                "Math.pow(q.heightmap(v.originx + 16, v.originz - 16) - q.heightmap(v.originx, v.originz), 2) + "
                "Math.pow(q.heightmap(v.originx + 16, v.originz + 16) - q.heightmap(v.originx, v.originz), 2)) / 4) <= 5 && "
                f"q.heightmap(v.originx, v.originz) > {heightmap_base} && q.heightmap(v.originx - 16, v.originz - 16) > {heightmap_base} && "
                f"q.heightmap(v.originx - 16, v.originz + 16) > {heightmap_base} && q.heightmap(v.originx + 16, v.originz - 16) > {heightmap_base} && "
                f"q.heightmap(v.originx + 16, v.originz + 16) > {heightmap_base} ? "
                "(q.heightmap(v.originx, v.originz) + q.heightmap(v.originx - 16, v.originz - 16) + "
                "q.heightmap(v.originx - 16, v.originz + 16) + q.heightmap(v.originx + 16, v.originz - 16) + "
                "q.heightmap(v.originx + 16, v.originz + 16)) / 5 - "
                f"{floor_height} : -9999"
            )

    # Then handle feature creation based on snap/block_check
    if spawn_rules.snap:
        create_snap_feature_files(structure_name, spawn_rules, y_formula, biome_filter, floor_height)
    elif spawn_rules.block_check:
        create_block_check_feature_rules(structure_name, spawn_rules)
    else:
        # Regular feature rules
        feature_rule_content = {
            "format_version": "1.13.0",
            "minecraft:feature_rules": {
                "description": {
                    "identifier": f"{CONFIG.identifier_prefix}:struct_{structure_name}_rule",
                    "places_feature": f"{CONFIG.identifier_prefix}:struct_{structure_name}{feature_type}"
                },
                "conditions": {
                    "placement_pass": "first_pass",
                    "minecraft:biome_filter": [biome_filter]
                },
                "distribution": {
                    "iterations": 1,
                    "scatter_chance": chance,
                    "x": "-16",
                    "y": y_formula,
                    "z": "-16"
                }
            }
        }

        feature_rule_path = FEATURE_RULES_PATH / f"struct_{structure_name}_rule.json"
        with feature_rule_path.open('w') as feature_file:
            json.dump(feature_rule_content, feature_file, indent=2)

def create_block_check_feature_rules(structure_name: str, spawn_rules: SpawnRules):
    # Handle `y` value range or fixed height
    if isinstance(spawn_rules.y, list) and len(spawn_rules.y) == 2:
        y_formula = {"distribution": "uniform", "extent": spawn_rules.y}
    else:
        y_formula = f"{spawn_rules.y}" if spawn_rules.y is not None else "query.heightmap(v.originx, v.originz) + 1"  # Use defined Y or default to heightmap

    biome_filter = {
        "any_of": [{"test": "has_biome_tag", "operator": "==", "value": biome} for biome in spawn_rules.include_biomes],
        "none_of": [{"test": "has_biome_tag", "operator": "==", "value": biome} for biome in spawn_rules.exclude_biomes or []]
    }
    places_feature = f"{CONFIG.identifier_prefix}:struct_{structure_name}_check_sequence"

    feature_rule_content = {
        "format_version": "1.20.30",
        "minecraft:feature_rules": {
            "description": {
                "identifier": f"{CONFIG.identifier_prefix}:struct_{structure_name}_placement",
                "places_feature": places_feature
            },
            "conditions": {
                "placement_pass": "first_pass",
                "minecraft:biome_filter": [biome_filter]
            },
            "distribution": {
                "iterations": 1,
                "scatter_chance": spawn_rules.chance,
                "x": "-16",
                "y": y_formula,
                "z": "-16",
                "coordinate_eval_order": "zyx"
            }
        }
    }

    feature_rule_path = FEATURE_RULES_PATH / f"struct_{structure_name}_placement.json"
    with feature_rule_path.open('w') as feature_file:
        json.dump(feature_rule_content, feature_file, indent=2)

    create_sequence_feature_for_block_check(structure_name, spawn_rules)

def create_snap_feature_files(structure_name: str, spawn_rules: SpawnRules, y_formula, biome_filter, floor_height: int):
    snap_config = spawn_rules.snap
    if not snap_config:
        return

    # Create sequence features array
    sequence_features = []
    
    # Add block check if present
    if spawn_rules.block_check:
        block_check_feature = f"{CONFIG.identifier_prefix}:struct_{structure_name}_block_check"
        sequence_features.append(block_check_feature)
        
        # Create block check feature
        block_check_content = {
            "format_version": "1.13.0",
            "minecraft:single_block_feature": {
                "description": {
                    "identifier": block_check_feature
                },
                "places_block": "minecraft:stone",
                "enforce_placement_rules": True,
                "enforce_survivability_rules": True,
                "may_attach_to": {
                    "bottom": spawn_rules.block_check.on_blocks
                }
            }
        }
        block_check_path = WORLD_GEN_TEMPLATE_PATH / f"struct_{structure_name}_block_check.json"
        with block_check_path.open('w') as block_check_file:
            json.dump(block_check_content, block_check_file, indent=2)

    # Create structure and room features first
    feature_type = determine_feature_type(structure_name)
    if feature_type == "_sequence":
        # Create base structure feature
        structure_feature_name = f"{CONFIG.identifier_prefix}:struct_{structure_name}_feature"
        feature_content = {
            "format_version": "1.13.0",
            "minecraft:structure_template_feature": {
                "description": {
                    "identifier": structure_feature_name
                },
                "structure_name": f"{CONFIG.identifier_prefix}:{structure_name}",
                "adjustment_radius": 0,
                "facing_direction": "south",
                "constraints": {}
            }
        }
        feature_path = WORLD_GEN_TEMPLATE_PATH / f"struct_{structure_name}_feature.json"
        with feature_path.open('w') as feature_file:
            json.dump(feature_content, feature_file, indent=2)

        # Create room aggregate sequence
        room_sequence_content = {
            "format_version": "1.13.0",
            "minecraft:sequence_feature": {
                "description": {
                    "identifier": f"{CONFIG.identifier_prefix}:struct_{structure_name}_combined"
                },
                "features": [
                    structure_feature_name,
                    f"{CONFIG.identifier_prefix}:struct_{structure_name}_room_aggregate"
                ]
            }
        }
        room_sequence_path = WORLD_GEN_TEMPLATE_PATH / f"struct_{structure_name}_combined.json"
        with room_sequence_path.open('w') as sequence_file:
            json.dump(room_sequence_content, sequence_file, indent=2)

        # Update the structure feature name to use the combined sequence
        structure_feature_name = f"{CONFIG.identifier_prefix}:struct_{structure_name}_combined"
    
    # Create search feature using the appropriate structure feature
    search_feature_content = {
        "format_version": "1.13",
        "minecraft:search_feature": {
            "description": {
                "identifier": f"{CONFIG.identifier_prefix}:struct_{structure_name}_search"
            },
            "places_feature": structure_feature_name,
            "search_volume": {
                "min": [0, -floor_height, 0],
                "max": [0, -(floor_height - 1), 0]
            },
            "search_axis": "-y"
        }
    }
    search_feature_path = WORLD_GEN_TEMPLATE_PATH / f"struct_{structure_name}_search.json"
    with search_feature_path.open('w') as search_file:
        json.dump(search_feature_content, search_file, indent=2)

    # Create snap feature
    snap_feature_content = {
        "format_version": "1.13",
        "minecraft:snap_to_surface_feature": {
            "description": {
                "identifier": f"{CONFIG.identifier_prefix}:struct_{structure_name}_snap"
            },
            "feature_to_snap": f"{CONFIG.identifier_prefix}:struct_{structure_name}_search",
            "surface": snap_config.surface,
            "vertical_search_range": snap_config.range
        }
    }
    snap_feature_path = WORLD_GEN_TEMPLATE_PATH / f"struct_{structure_name}_snap.json"
    with snap_feature_path.open('w') as snap_file:
        json.dump(snap_feature_content, snap_file, indent=2)

    # Add snap feature to sequence
    sequence_features.append(f"{CONFIG.identifier_prefix}:struct_{structure_name}_snap")

    # Create and save final sequence feature
    sequence_feature_name = f"{CONFIG.identifier_prefix}:struct_{structure_name}_snap_sequence"
    sequence_content = {
        "format_version": "1.13.0",
        "minecraft:sequence_feature": {
            "description": {
                "identifier": sequence_feature_name
            },
            "features": sequence_features
        }
    }
    sequence_path = WORLD_GEN_TEMPLATE_PATH / f"struct_{structure_name}_snap_sequence.json"
    with sequence_path.open('w') as sequence_file:
        json.dump(sequence_content, sequence_file, indent=2)

    # Create final feature rule
    feature_rule_content = {
        "format_version": "1.20.30",
        "minecraft:feature_rules": {
            "description": {
                "identifier": f"{CONFIG.identifier_prefix}:struct_{structure_name}_placement",
                "places_feature": sequence_feature_name
            },
            "conditions": {
                "placement_pass": "first_pass",
                "minecraft:biome_filter": [biome_filter]
            },
            "distribution": {
                "iterations": 1,
                "scatter_chance": spawn_rules.chance,
                "x": "-16",
                "y": y_formula,
                "z": "-16",
                "coordinate_eval_order": "zyx"
            }
        }
    }

    feature_rule_path = FEATURE_RULES_PATH / f"struct_{structure_name}_placement.json"
    with feature_rule_path.open('w') as feature_file:
        json.dump(feature_rule_content, feature_file, indent=2)

def create_sequence_feature_for_block_check(structure_name: str, spawn_rules: SpawnRules):
    feature_type = determine_feature_type(structure_name)
    places_feature = f"{CONFIG.identifier_prefix}:struct_{structure_name}{feature_type}"

    sequence_content = {
        "format_version": "1.13.0",
        "minecraft:sequence_feature": {
            "description": {
                "identifier": f"{CONFIG.identifier_prefix}:struct_{structure_name}_check_sequence"
            },
            "features": [
                f"{CONFIG.identifier_prefix}:struct_{structure_name}_block_check",
                f"{CONFIG.identifier_prefix}:struct_{structure_name}_scatter"
            ]
        }
    }

    sequence_path = WORLD_GEN_TEMPLATE_PATH / f"struct_{structure_name}_check_sequence.json"
    with sequence_path.open('w') as sequence_file:  # Fixed: sequence_file.open -> sequence_path.open
        json.dump(sequence_content, sequence_file, indent=2)

    block_check_content = {
        "format_version": "1.13.0",
        "minecraft:single_block_feature": {
            "description": {
                "identifier": f"{CONFIG.identifier_prefix}:struct_{structure_name}_block_check"
            },
            "places_block": "minecraft:stone",
            "enforce_placement_rules": True,
            "enforce_survivability_rules": True,
            "may_attach_to": {
                "bottom": spawn_rules.block_check.on_blocks
            }
        }
    }
    block_check_path = WORLD_GEN_TEMPLATE_PATH / f"struct_{structure_name}_block_check.json"
    with block_check_path.open('w') as block_check_file:  # Fixed: block_check_file.open -> block_check_path.open
        json.dump(block_check_content, block_check_file, indent=2)

    scatter_content = {
        "format_version": "1.21.0",
        "minecraft:scatter_feature": {
            "description": {
                "identifier": f"{CONFIG.identifier_prefix}:struct_{structure_name}_scatter"
            },
            "iterations": 1,
            "x": "0",
            "y": f"-{spawn_rules.floor_height}",  # Place based on floor height
            "z": "0",
            "coordinate_eval_order": "zyx",
            "places_feature": places_feature
        }
    }
    scatter_path = WORLD_GEN_TEMPLATE_PATH / f"struct_{structure_name}_scatter.json"
    with scatter_path.open('w') as scatter_file:  # Fixed: scatter_file.open -> scatter_path.open
        json.dump(scatter_content, scatter_file, indent=2)

def determine_feature_type(structure_name: str) -> str:
    for other_structure in CONFIG.structures.keys():
        if other_structure.startswith(f"{structure_name}/"):
            return "_sequence"
    return "_feature"


def generate_scatter_and_aggregate(structure_name: str, bounds: StructureConfig):
    """Generates a single aggregate feature with separate weighted features for each level,
       linking rooms based on linked_level values within each room."""
    if not bounds.room_grid:
        return

    sanitized_structure_name = structure_name.replace('/', '_').replace('.', '_')
    aggregate_name = f"struct_{sanitized_structure_name}_room_aggregate"
    aggregate_content = {
        "format_version": "1.13.0",
        "minecraft:aggregate_feature": {
            "description": {
                "identifier": f"{CONFIG.identifier_prefix}:{aggregate_name}"
            },
            "features": []
        }
    }

    # Track rooms associated with each level based on linked_level
    level_room_map = {level: [] for level in set(room.level for room in bounds.room_grid)}

    # Populate level_room_map with rooms linked by linked_level
    for room_name, room_config in CONFIG.structures.items():
        if room_config.linked_level is not None and room_name.startswith(f"{structure_name}/room."):
            level_room_map[room_config.linked_level].append(room_name)

    # Generate aggregate and scatter features for each grid slot marked with "x"
    scatter_index = 1
    for room in bounds.room_grid:
        start_offset = room.start_offset or [0, 0, 0]
        gutter_width = room.gutter_width or 0
        room_size = room.room_size or 16
        level = room.level

        # Iterate over the grid and create scatter features at each "x"
        for row_index, row in enumerate(room.grid):
            for col_index, cell in enumerate(row):
                if (cell == "x"):
                    x_position = start_offset[0] + col_index * (room_size + gutter_width)
                    y_position = start_offset[1]
                    z_position = start_offset[2] + row_index * (room_size + gutter_width)

                    scatter_name = f"struct_{sanitized_structure_name}_room_{scatter_index}_scatter"
                    scatter_content = {
                        "format_version": "1.13.0",
                        "minecraft:scatter_feature": {
                            "description": {
                                "identifier": f"{CONFIG.identifier_prefix}:{scatter_name}"
                            },
                            "iterations": 1,
                            "x": x_position,
                            "y": y_position,
                            "z": z_position,
                            "places_feature": f"{CONFIG.identifier_prefix}:struct_{sanitized_structure_name}_level_{level}_weight"
                        }
                    }
                    scatter_path = WORLD_GEN_TEMPLATE_PATH / f"{scatter_name}.json"
                    with scatter_path.open('w') as scatter_file:  # Fixed: scatter_file.open -> scatter_path.open
                        json.dump(scatter_content, scatter_file, indent=2)

                    aggregate_content["minecraft:aggregate_feature"]["features"].append(f"{CONFIG.identifier_prefix}:{scatter_name}")
                    scatter_index += 1

    # Save the aggregate feature
    aggregate_path = WORLD_GEN_TEMPLATE_PATH / f"{aggregate_name}.json"
    with aggregate_path.open('w') as aggregate_file:  # Fixed: aggregate_file.open -> aggregate_path.open
        json.dump(aggregate_content, aggregate_file, indent=2)

    # Generate weighted random features for each level
    for level, rooms in level_room_map.items():
        weight_name = f"struct_{sanitized_structure_name}_level_{level}_weight"
        weight_content = {
            "format_version": "1.20.30",
            "minecraft:weighted_random_feature": {
                "description": {
                    "identifier": f"{CONFIG.identifier_prefix}:{weight_name}"
                },
                "features": [
                    [f"{CONFIG.identifier_prefix}:struct_{room.replace('/', '_').replace('.', '_')}_feature", 1]
                    for room in rooms
                ]
            }
        }
        weight_path = WORLD_GEN_TEMPLATE_PATH / f"{weight_name}.json"
        with weight_path.open('w') as weight_file:  # Fixed: weight_file.open -> weight_path.open
            json.dump(weight_content, weight_file, indent=2)

def create_sequence_feature(structure_name: str):
    sequence_content = {
        "format_version": "1.13.0",
        "minecraft:sequence_feature": {
            "description": {
                "identifier": f"{CONFIG.identifier_prefix}:struct_{structure_name}_sequence"
            },
            "features": [
                f"{CONFIG.identifier_prefix}:struct_{structure_name}_feature",
                f"{CONFIG.identifier_prefix}:struct_{structure_name}_room_aggregate"
            ]
        }
    }

    sequence_path = WORLD_GEN_TEMPLATE_PATH / f"struct_{structure_name}_sequence.json"
    with sequence_path.open('w') as sequence_file:
        json.dump(sequence_content, sequence_file, indent=2)


for structure_name, bounds in CONFIG.structures.items():
    structure_world_gen = CONFIG.world_gen
    if bounds.world_gen is not None:
        structure_world_gen = bounds.world_gen

    selection = SelectionGroup(SelectionBox(
        [min(bounds.from_[i], bounds.to[i]) for i in range(3)],
        [max(bounds.from_[i], bounds.to[i]) + 1 for i in range(3)],
    ))

    out_path = CACHE_PATH / Path(f'{structure_name}.mcstructure')
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    shutil.copy(STRUCTURE_PATH, out_path)

    mcstructure = amulet.load_level(str(out_path))
    mcstructure.level_wrapper._bounds['main'] = selection

    try:
        structure = world.extract_structure(selection, dimension="minecraft:overworld")
    except (ChunkLoadError, LoaderNoneMatched) as e:
        print(f"ERROR - Error loading structure for {structure_name}: {e}")
        continue

    version = world.translation_manager.get_version(world.level_wrapper.platform, world.level_wrapper.version)

    # Build replacement mapping for all configs at once to avoid conflicts
    replace_configs = CONFIG.get_replace_configs(structure_name)
    block_replacements = {}  # Maps universal_block_id to replacement_block_id
    
    # First pass: analyze all blocks and build replacement mapping
    for chunk, slices, _ in structure.get_chunk_slice_box('main', selection):
        for block_entity in chunk.block_entities.values():
            nbt = block_entity.nbt.compound
            utags = nbt.get_compound("utags", CompoundTag())
            if utags:
                loot_tag = utags.get_string("LootTable", StringTag()).py_str
                if loot_tag:
                    # Convert Java loot table format to Bedrock format
                    # Handle both namespaced (minecraft:structures/foo) and simple (structures/foo) formats
                    if ':' in loot_tag:
                        namespace, path = loot_tag.split(':', 1)
                    else:
                        namespace = "minecraft"
                        path = loot_tag
                    
                    # Replace "structures" with "struct" in the path
                    processed_path = path.replace("structures", "struct")
                    
                    # Create the Bedrock loot table path using the project's identifier prefix
                    bedrock_loot_path = f"{CONFIG.identifier_prefix}:struct_{processed_path}"
                    nbt["LootTable"] = StringTag(f"loot_tables/{processed_path}")
                    utags["Findable"] = ByteTag(1)
                    # Safe removal (avoids KeyError if Items missing)
                    utags.pop("Items", None)
                    chunk.changed = True
        try:
            for universal_block_id in range(len(structure.block_palette)):
                universal_block = structure.block_palette[universal_block_id]
                # Convert to version-specific format preserving properties
                version_block = version.block.from_universal(universal_block)[0]
                
                # Check each replacement config to see if this block matches
                for replace_config in replace_configs:
                    from_block = replace_config.from_
                    to_block = replace_config.to
                    
                    # Direct comparison of namespace, name and properties
                    if (version_block.namespace == from_block.namespace and 
                        version_block.base_name == from_block.base_name):
                        
                        # Check if all specified properties match (ignoring extra properties)
                        properties_match = True
                        for prop in replace_config.conditional_properties:
                            from_value = from_block.properties.get(prop)
                            version_value = version_block.properties.get(prop)
                            if from_value != version_value:
                                properties_match = False
                                break
                        
                        if properties_match:
                            # Convert to universal format with properties and get block ID
                            to_block_universal = version.block.to_universal(to_block)[0]
                            to_block_id = structure.block_palette.get_add_block(to_block_universal)
                            block_replacements[universal_block_id] = to_block_id
                            
                            print(f"DEBUG - Matching block: {version_block.namespace}:{version_block.base_name}{version_block.properties} -> {to_block_universal.namespace}:{to_block_universal.base_name}{to_block_universal.properties}")
                            break  # Found a match, don't check other configs for this block
                
        except (ChunkLoadError, LoaderNoneMatched) as e:
            print(f"ERROR - Error processing chunk {chunk.cx}, {chunk.cz} for {structure_name}: {e}")
            continue
    
    # Second pass: apply all replacements at once
    if block_replacements:
        for chunk, slices, _ in structure.get_chunk_slice_box('main', selection):
            try:
                blocks = chunk.blocks[slices]
                for from_id, to_id in block_replacements.items():
                    blocks[blocks == from_id] = to_id
                chunk.blocks[slices] = blocks
                chunk.changed = True
                
            except (ChunkLoadError, LoaderNoneMatched) as e:
                print(f"ERROR - Error applying replacements to chunk {chunk.cx}, {chunk.cz} for {structure_name}: {e}")
                continue

    structure.save(mcstructure.level_wrapper)

    if not structure_world_gen:
        print(f'Skipping world generation files for {structure_name} due to world_gen=False')
        continue

    feature_name = f"struct_{structure_name.replace('/', '_').replace('.', '_')}_feature"
    feature_content = {
        "format_version": "1.13.0",
        "minecraft:structure_template_feature": {
            "description": {
                "identifier": f"{CONFIG.identifier_prefix}:{feature_name}"
            },
            "structure_name": f"{CONFIG.identifier_prefix}:{structure_name}",
            "adjustment_radius": 0,
            "facing_direction": "south",
            "constraints": {}
        }
    }

    feature_path = WORLD_GEN_TEMPLATE_PATH / f"{feature_name}.json"
    with feature_path.open('w') as feature_file:
        json.dump(feature_content, feature_file, indent=2)

    feature_type = determine_feature_type(structure_name)
    if feature_type == "_sequence":
        create_sequence_feature(structure_name)

    if bounds.spawn_rules:
        create_feature_rules(structure_name, bounds.spawn_rules, feature_type)

    if bounds.room_grid:
        generate_scatter_and_aggregate(structure_name, bounds)

shutil.copytree(CACHE_PATH, CONFIG.export_dir, dirs_exist_ok=True)
with CACHED_HASH_PATH.open('wb') as f:
    f.write(current_hash)

world.close()

temp_dir = Path(os.getenv("ROOT_DIR")) / Path(".regolith/tmp/data/structure_convert/cache")
remove_readonly(temp_dir)
remove_readonly(".")


