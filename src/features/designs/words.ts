import type { DesignStatus } from '@/domain/design/contract';

export const STATUS_WORD: Record<DesignStatus, string> = {
  draft: 'Only you',
  published: 'In the lookbook',
  pending: 'Waiting for the shop',
  hidden: 'Taken down',
};
