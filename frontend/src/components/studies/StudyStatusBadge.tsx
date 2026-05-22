'use client';

import { Badge, type BadgeProps } from '@chakra-ui/react';

type StudyStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REVIEWED';

interface StudyStatusBadgeProps extends Omit<BadgeProps, 'colorScheme'> {
  status: StudyStatus;
}

const statusConfig: Record<StudyStatus, { colorScheme: string; label: string }> = {
  PENDING: { colorScheme: 'gray', label: 'Pending' },
  PROCESSING: { colorScheme: 'blue', label: 'Processing' },
  COMPLETED: { colorScheme: 'green', label: 'Completed' },
  FAILED: { colorScheme: 'red', label: 'Failed' },
  REVIEWED: { colorScheme: 'purple', label: 'Reviewed' },
};

export function StudyStatusBadge({ status, ...props }: StudyStatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.PENDING;

  return (
    <Badge colorScheme={config.colorScheme} {...props}>
      {config.label}
    </Badge>
  );
}
