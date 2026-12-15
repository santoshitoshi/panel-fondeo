'use client';

import type { ReactNode } from 'react';
import { sonar } from '../sonido/sonar.ts';

type Props = {
  checked: boolean;
  onChange: (valor: boolean) => void;
  disabled?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
};

/** Switch accesible: un `<input role="switch">` real con la pista dibujada por CSS (`.switch`). */
export function Interruptor({ checked, onChange, disabled, ...aria }: Props): ReactNode {
  return <input type="checkbox" role="switch" className="switch" checked={checked} disabled={disabled} onChange={(e) => { onChange(e.target.checked); sonar('switch'); }} {...aria} />;
}
