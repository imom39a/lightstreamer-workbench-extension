export const firefoxExtensionId = "lightstreamer-workbench@imom39a";
export const firefoxRequiredData = ["websiteContent", "browsingActivity", "personallyIdentifyingInfo", "healthInfo", "financialAndPaymentInfo", "authenticationInfo", "personalCommunications", "locationInfo"];
export function extensionManifest(source, browser) {
  if (!['chrome', 'firefox'].includes(browser)) throw new Error(`Unsupported browser: ${browser}`);
  const manifest = structuredClone(source);
  if (browser === 'chrome') return manifest;
  manifest.description = source.description.replace('Chrome DevTools', 'Firefox Developer Tools');
  manifest.background = { scripts: [source.background.service_worker], type: 'module' };
  manifest.incognito = 'not_allowed';
  manifest.content_security_policy = { extension_pages: "script-src 'self'; object-src 'none'; connect-src 'self' https://www.google-analytics.com" };
  manifest.browser_specific_settings = { gecko: { id: firefoxExtensionId, strict_min_version: '140.0', data_collection_permissions: { required: firefoxRequiredData, optional: ['technicalAndInteraction'] } } };
  return manifest;
}
