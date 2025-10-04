import ScriptingModule from "./scriptingModule";
import { registerBlocks } from "../config/blocks";

interface BlockFilter {
  blockIds?: string[];
  blockTags?: string[];
  blockStates?: {
    state: string;
    value?: string | number | boolean;
  }[];
}

export interface BlockState {
  state: string;
  value: number | string | boolean | Array<string | number>;
}

export interface BlockBehaviorProperties {}

export class BlockBehavior {
  static registry: {
    [key: string]: any;
  } = {};

  static register(
    config: { id: string } & Partial<BlockBehaviorProperties>
  ): void {
    const { id, ...behaviorConfigs } = config;

    Object.entries(behaviorConfigs).forEach(([key, value]) => {
      if (this.registry[key]) {
        const BehaviorClass = this.registry[key];
        if (
          BehaviorClass &&
          typeof BehaviorClass.registerBehavior === "function"
        ) {
          BehaviorClass.registerBehavior({ id, ...value });
        } else {
          console.error(`No registerBehavior found for block type: ${key}`);
        }
      }
    });
  }

  static registerSubclass<T extends keyof BlockBehaviorProperties>(
    typeOrClass: T | (new () => any),
    subclass?: any
  ): void {
    if (typeof typeOrClass === "string") {
      this.registry[typeOrClass] = subclass;
    } else {
      const className = typeOrClass.name.toLowerCase();
      this.registry[className] = typeOrClass;
    }
  }

  static initialize(): void {
    Object.entries(this.registry).forEach(([key, BehaviorClass]) => {
      if (typeof BehaviorClass.initialize === "function") {
        BehaviorClass.initialize();
      } else if (typeof BehaviorClass === "function") {
        new BehaviorClass();
      }
    });
  }
}

export default class BlockModule extends ScriptingModule {
  constructor() {
    super("BlockModule");
  }

  public onInitialize(): void {
    registerBlocks();
  }
}
