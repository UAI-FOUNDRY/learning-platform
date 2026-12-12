import React from 'react';
import Badge from '../common/Badge';
import { COURSE_STATUS_LABELS, COURSE_STATUS_TONES } from '../../utils/constants';

export default function StatusBadge({ status }) {
  const key = (status || 'draft').toLowerCase();
  return <Badge tone={COURSE_STATUS_TONES[key] || 'neutral'}>{COURSE_STATUS_LABELS[key] || status}</Badge>;
}
