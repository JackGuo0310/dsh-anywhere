import { createClientModule } from './client-module.js';
window.__ModuleLoader__?.load({
    id: '@jackguo0310/dsh-anywhere',
    factory(require) {
        return createClientModule(require('react'));
    },
});
//# sourceMappingURL=client-entry.js.map