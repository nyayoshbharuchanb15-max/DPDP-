import { AlertCircle, CheckCircle2, MinusCircle } from 'lucide-react';
import { ComplianceStatus } from '../types/dpdp';

interface StatusLabelProps {
  status: ComplianceStatus;
}

export function StatusLabel({ status }: StatusLabelProps) {
  if (status === 'Compliant') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-800 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 text-green-700 shrink-0" aria-hidden="true" />
        <span>Compliant</span>
      </span>
    );
  }
  if (status === 'Partial') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 whitespace-nowrap shrink-0">
        <MinusCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
        <span>Partial</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 whitespace-nowrap shrink-0">
      <AlertCircle className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />
      <span>Non-Compliant</span>
    </span>
  );
}
