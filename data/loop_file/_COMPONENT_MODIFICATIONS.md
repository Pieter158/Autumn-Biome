# Component Modification System for Loop File Templates

## Overview

The enhanced loop file system now supports modifying components in template files conditionally. This allows you to use a single base template and modify it for different block variants without creating multiple template files.

## Features

### 1. Add Components

Add new components to blocks that don't exist in the base template:

```json
{
  "component_modifications": {
    "add_components": {
      "minecraft:waterlogged": {},
      "minecraft:container": {
        "private": false,
        "cant_be_siphoned_from": false,
        "container_type": "container",
        "slots": 27
      }
    }
  }
}
```

### 2. Remove Components

Remove components that exist in the base template:

```json
{
  "component_modifications": {
    "remove_components": [
      "minecraft:destructible_by_explosion",
      "tag:plant",
      "tag:nonsolid"
    ]
  }
}
```

### 3. Modify Components

Update existing components with new values:

```json
{
  "component_modifications": {
    "modify_components": {
      "minecraft:destructible_by_explosion": {
        "explosion_resistance": "${explosion_resistance}"
      }
    }
  }
}
```

### 4. Add Components to Permutations

Add components to specific permutations based on condition patterns:

```json
{
  "component_modifications": {
    "add_permutation_components": {
      "*": {
        "minecraft:waterlogged": {}
      },
      "q.block_state('minecraft:cardinal_direction') == 'north'": {
        "minecraft:light_emission": 2
      }
    }
  }
}
```

## Usage Examples

### Example 1: Blast Resistant Banners

```json
{
  "files": [
    {
      "var": [
        {
          "id": "nether",
          "lang": "Nether",
          "explosion_resistance": 1000
        },
        {
          "id": "overworld",
          "lang": "Overworld",
          "explosion_resistance": 0
        }
      ],
      "files": [
        {
          "output": "BP/blocks/banner/${id}_banner.json",
          "template": "templates/blocks/banner.block.json",
          "component_modifications": {
            "modify_components": {
              "minecraft:destructible_by_explosion": {
                "explosion_resistance": "${explosion_resistance}"
              }
            }
          }
        }
      ]
    }
  ]
}
```

### Example 2: Conditional Storage Blocks

```json
{
  "files": [
    {
      "var": [
        {
          "id": "wooden_chest",
          "type": "storage",
          "slots": 27
        },
        {
          "id": "decorative_vase",
          "type": "decoration"
        }
      ],
      "files": [
        {
          "output": "BP/blocks/${id}.json",
          "template": "templates/blocks/base_block.json",
          "component_modifications": {
            "add_components": {
              "minecraft:container": {
                "slots": "${slots}"
              }
            }
          },
          "include": {
            "type": "storage"
          }
        },
        {
          "output": "BP/blocks/${id}.json",
          "template": "templates/blocks/base_block.json",
          "include": {
            "type": "decoration"
          }
        }
      ]
    }
  ]
}
```

### Example 3: Waterloggable Blocks

```json
{
  "files": [
    {
      "var": [
        {
          "id": "stone_table",
          "waterloggable": true
        },
        {
          "id": "wood_table",
          "waterloggable": false
        }
      ],
      "files": [
        {
          "output": "BP/blocks/table/${id}.json",
          "template": "templates/blocks/table.block.json",
          "component_modifications": {
            "add_components": {
              "minecraft:waterlogged": {}
            }
          },
          "include": {
            "waterloggable": true
          }
        },
        {
          "output": "BP/blocks/table/${id}.json",
          "template": "templates/blocks/table.block.json",
          "include": {
            "waterloggable": false
          }
        }
      ]
    }
  ]
}
```

## How It Works

1. The system processes each file template in the loop file configuration
2. For each variable that matches the include/exclude filters, it:
   - Loads the base template
   - Applies any component modifications specified
   - Replaces placeholders with variable values
   - Outputs the modified template to the specified location

## Variable Placeholder Support

All component modification values support variable placeholders using `${variable_name}` syntax:

- `"explosion_resistance": "${explosion_resistance}"` - Replace with variable value
- `"slots": "${slots}"` - Numeric values work too
- `"texture": "sb:${id}_texture"` - String interpolation

## Combining with Include/Exclude Filters

Use include/exclude filters to apply different modifications to different subsets of your variables:

```json
{
  "include": {
    "type": "storage"
  },
  "exclude": {
    "material": "glass"
  }
}
```

This allows you to create complex conditional logic without cluttering your template files.
