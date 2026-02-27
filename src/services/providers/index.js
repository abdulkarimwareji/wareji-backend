import { EvcProvider } from './evcProvider.js';
import { EdahabProvider } from './edahabProvider.js';
import { ZaadProvider } from './zaadProvider.js';
import { SahalProvider } from './sahalProvider.js';
import { SmartVistaProvider } from './smartVistaProvider.js';

const providers = {
  evc: new EvcProvider(),
  edahab: new EdahabProvider(),
  zaad: new ZaadProvider(),
  sahal: new SahalProvider(),
  bank: new SmartVistaProvider(), // BPC SmartVista integration
};

export function getProviderByRail(railId) {
  return providers[railId] || null;
}

export function getProviderName(railId) {
  return {
    evc: 'evc_plus',
    edahab: 'edahab',
    zaad: 'zaad',
    sahal: 'sahal',
    bank: 'central_bank_switch'
  }[railId] || 'generic';
}
