// Global type declarations for Overhauled Minecraft Add-on

declare module "@minecraft/server" {
  // Override BlockStateSuperset to allow any string key
  interface BlockStateSuperset {
    // Allow any string as a block state key with any value
    [key: string]: any;
  }

  // Extend BlockPermutation methods to handle any custom states
  interface BlockPermutation {
    withState(state: string, value: any): BlockPermutation;
    getState(state: string): any;
    getAllStates(): Record<string, any>;
  }
}

export {};
