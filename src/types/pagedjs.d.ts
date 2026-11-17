declare module "pagedjs" {
  export class Previewer {
    constructor(options?: Record<string, unknown>);
    polisher: {
      destroy: () => void;
      setup: () => unknown;
      add: (...stylesheets: Array<string | Record<string, string>>) => Promise<unknown>;
    };
    preview(
      content?: Element | DocumentFragment,
      stylesheets?: Array<string | Record<string, string>>,
      renderTo?: HTMLElement | null,
    ): Promise<{
      pages: unknown[];
      performance: number;
      size: unknown;
    }>;
  }

  export class Chunker {}
  export class Polisher {
    destroy: () => void;
  }
  export class Handler {}
}
