export type PluginCategory = 'file' | 'metadata' | 'reader';
export type PluginCapability = 'local-metadata' | 'configuration' | 'metadata-candidates' | 'metadata-scrape' | 'subscription-tracking';

export interface PluginConfigFieldDescriptor {
  id: string;
  label: string;
  inputType: 'password' | 'text';
}

export interface PluginConfigDescriptor {
  title: string;
  fields: PluginConfigFieldDescriptor[];
}

export interface PluginDescriptor {
  id: string;
  name: string;
  description: string;
  category: PluginCategory;
  capabilities: PluginCapability[];
  config?: PluginConfigDescriptor;
  configured?: boolean;
  enabled: boolean;
  locked: boolean;
  builtIn: boolean;
  trackingUrlLabel?: string;
  trackingUrlPlaceholder?: string;
}

export interface PluginSettings {
  enabledPluginIds: string[];
  plugins: PluginDescriptor[];
}

export interface PluginConfigStatus {
  configured: boolean;
  [key: string]: boolean | number | string;
}

export type UpdatePluginConfigRequest = Record<string, string>;
