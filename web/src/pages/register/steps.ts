import { addresses } from '@/auth/access';

export const steps = [
  { label: 'Company details', address: addresses.register },
  { label: 'Contact person', address: addresses.registerContact },
  { label: 'Documents', address: addresses.registerDocuments },
] as const;
