import { createClientModule } from './client-module.js'

declare global {
  interface Window {
    __ModuleLoader__?: {
      load(module: { id: string; factory(require: (id: string) => unknown): unknown }): void
    }
  }
}

window.__ModuleLoader__?.load({
  id: '@jackguo0310/dsh-anywhere',
  factory(require) {
    return createClientModule(require('react') as Parameters<typeof createClientModule>[0])
  },
})
