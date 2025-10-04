# Copilot Instructions for Overhauled Minecraft Add-on

## Architecture Overview

This is a **Regolith-based Minecraft Bedrock add-on** with sophisticated **data-driven content generation** and a **modular TypeScript scripting system**. The project uses Python filters for build-time code generation and TypeScript modules for runtime behavior.

### Core System Components

1. **Regolith Build Pipeline** (`config.json`): Multi-stage filter system

   - `loop_file`: Generates content from JSON templates with variables
   - `injector`: Merges JSON data across files
   - `ts_compile_minify`: Compiles TypeScript with optional obfuscation
   - `feature_generator`: Creates world generation features

2. **Modular Script Architecture** (`packs/BP/scripts/`):

   - `main.ts`: Module initialization entry point
   - `modules/`: Core scripting modules extending `ScriptingModule`
   - `config/`: Registration and configuration files

3. **Behavior Registration System**: Dynamic class-based registration
   - `BlockBehavior.register()` for blocks
   - `ItemBehavior.register()` for items
   - `CustomEffectRegistry.registerEffect()` for effects

## Critical Development Patterns

### Data-Driven Content Generation

Files in `data/loop_file/` (like `foliage.json`) define **templates + variables** that generate hundreds of content files:

```json
{
  "var": [{ "id": "flower_name", "sound": "grass" }],
  "files": [
    { "output": "BP/blocks/${id}.json", "template": "templates/block.json" }
  ]
}
```

**Key Rule**: Never edit generated files directly - modify templates in `data/loop_file/templates/` and variable definitions.

### Custom Effect System with Intervals

Effects run on a **tick-based interval system** for performance:

```typescript
// Register with default interval (20 ticks = 1 second)
CustomEffectRegistry.registerEffect("plant_growth", handler, 20);

// Override per-effect
customEffects: [
  {
    type: "plant_growth",
    properties: { amplifier: 2, interval: 5 }, // Every 5 ticks
  },
];
```

### Block/Item Behavior Registration

Use the registry pattern for all behaviors:

```typescript
// In config files
BlockBehavior.registerSubclass("transform", TransformBlock);
BlockBehavior.register({
  id: "[NAMESPACE]:custom_block",
  transform: {
    /* config */
  },
  crop: { states: 4, growthRateMultiplier: 0.04 },
});
```

## Essential Workflows

### Adding New Content

1. **Blocks/Items**: Add to appropriate `data/loop_file/*.json` variable arrays
2. **Behaviors**: Create class in `modules/class/blocks|items/`, register in `config/`
3. **Effects**: Create handler function, register in `config/customEffects.ts`

### Build Commands

- `regolith run`: Full build pipeline
- `regolith run -f ts_compile_minify`: TypeScript compilation only
- Environment: `LOOP_FILE_VERBOSE=true` for detailed filter logging

### Script Structure Rules

- **Namespace**: All identifiers use `[NAMESPACE]` prefix (defined in `config/_config.ts`)
- **Modules**: Extend `ScriptingModule`, implement `onInitialize()`
- **Imports**: Use relative paths, avoid circular dependencies

## Project Conventions

### File Organization

- `data/`: Source templates and variables for generation
- `packs/BP/scripts/modules/class/`: Behavior implementation classes
- `packs/BP/scripts/config/`: Registration and configuration
- `filters/`: Python build-time processors

### Naming Conventions

- TypeScript: `camelCase` for variables, `PascalCase` for classes
- JSON IDs: `snake_case` with `[NAMESPACE]:` namespace prefix
- Files: Match class names, use descriptive paths

### State Management

- Block states: Use `[NAMESPACE]:` prefixed custom states
- Effect intervals: Always specify for performance-critical effects
- Module initialization: Register all behaviors in config files, not classes

## Key Integration Points

- **Custom Effects ↔ Items**: Effects applied via `EffectOptions` in item configs
- **Blocks ↔ Scripts**: Behavior classes registered via `BlockBehavior.registerSubclass()`
- **Templates ↔ Generated Content**: `loop_file` filter processes `${variable}` placeholders
- **Python Filters ↔ TypeScript**: Filters generate TS files that modules consume

**Performance Note**: Effects with intervals < 20 ticks should be carefully considered for performance impact.
