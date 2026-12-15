import { DEFAULT_INPUTS, type ControlInputs } from './sim/aircraft';
import { DEG } from './sim/math';

export interface SliderSpec {
  id:
    | 'cg'
    | 'decalage'
    | 'tail'
    | 'rudder'
    | 'dihedral'
    | 'stab'
    | 'warp'
    | 'wingInc'
    | 'ballast'
    | 'tailArm'
    | 'tailArea'
    | 'launch'
    | 'stretch'
    | 'bank';
  group: 'aircraft' | 'launch' | 'advanced';
  min: number;
  max: number;
  step: number;
  unit: string;
  fromDefault: (inputs: ControlInputs) => number;
  toInputs: (value: number, inputs: ControlInputs) => void;
  format: (value: number) => string;
}

export const SLIDERS: SliderSpec[] = [
  {
    id: 'cg',
    group: 'aircraft',
    min: 18,
    max: 62,
    step: 0.5,
    unit: '%',
    fromDefault: (i) => i.cgFraction * 100,
    toInputs: (v, i) => {
      i.cgFraction = v / 100;
    },
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    id: 'decalage',
    group: 'aircraft',
    min: -2,
    max: 7,
    step: 0.1,
    unit: '°',
    fromDefault: (i) => i.decalage / DEG,
    toInputs: (v, i) => {
      i.decalage = v * DEG;
    },
    format: (v) => `${v.toFixed(1)}°`,
  },
  {
    id: 'tail',
    group: 'advanced',
    min: -30,
    max: 40,
    step: 1,
    unit: 'mm',
    fromDefault: (i) => (i.tailHeight ?? 0) * 1000,
    toInputs: (v, i) => {
      i.tailHeight = v / 1000;
    },
    format: (v) => `${v > 0 ? '+' : ''}${v.toFixed(0)} mm`,
  },
  {
    id: 'rudder',
    group: 'advanced',
    min: -3,
    max: 3,
    step: 0.1,
    unit: '°',
    fromDefault: (i) => ((i.rudder ?? DEFAULT_INPUTS.rudder!) / DEG),
    toInputs: (v, i) => {
      i.rudder = v * DEG;
    },
    format: (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`,
  },
  {
    id: 'dihedral',
    group: 'advanced',
    min: 0,
    max: 10,
    step: 0.5,
    unit: '°',
    fromDefault: (i) => ((i.dihedral ?? DEFAULT_INPUTS.dihedral!) / DEG),
    toInputs: (v, i) => {
      i.dihedral = v * DEG;
    },
    format: (v) => `${v.toFixed(1)}°`,
  },
  {
    id: 'stab',
    group: 'advanced',
    min: -5,
    max: 5,
    step: 0.1,
    unit: '°',
    fromDefault: (i) => (i.stabTilt ?? 0) / DEG,
    toInputs: (v, i) => {
      i.stabTilt = v * DEG;
    },
    format: (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`,
  },
  {
    id: 'warp',
    group: 'advanced',
    min: -2,
    max: 2,
    step: 0.1,
    unit: '°',
    fromDefault: (i) => (i.wingWarp ?? 0) / DEG,
    toInputs: (v, i) => {
      i.wingWarp = v * DEG;
    },
    format: (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`,
  },
  {
    id: 'wingInc',
    group: 'advanced',
    min: -2,
    max: 8,
    step: 0.1,
    unit: '°',
    fromDefault: (i) => (i.wingIncidence ?? i.decalage) / DEG,
    toInputs: (v, i) => {
      i.wingIncidence = v * DEG;
    },
    format: (v) => `${v.toFixed(1)}°`,
  },
  {
    id: 'ballast',
    group: 'advanced',
    min: 0,
    max: 3,
    step: 0.1,
    unit: 'g',
    fromDefault: (i) => (i.ballast ?? 0) * 1000,
    toInputs: (v, i) => {
      i.ballast = v / 1000;
    },
    format: (v) => `${v.toFixed(1)} g`,
  },
  {
    id: 'tailArm',
    group: 'advanced',
    min: 70,
    max: 130,
    step: 1,
    unit: '%',
    fromDefault: (i) => (i.tailArmScale ?? 1) * 100,
    toInputs: (v, i) => {
      i.tailArmScale = v / 100;
    },
    format: (v) => `${v.toFixed(0)}%`,
  },
  {
    id: 'tailArea',
    group: 'advanced',
    min: 70,
    max: 130,
    step: 1,
    unit: '%',
    fromDefault: (i) => (i.tailAreaScale ?? 1) * 100,
    toInputs: (v, i) => {
      i.tailAreaScale = v / 100;
    },
    format: (v) => `${v.toFixed(0)}%`,
  },
  {
    id: 'launch',
    group: 'launch',
    min: 5,
    max: 75,
    step: 1,
    unit: '°',
    fromDefault: (i) => i.launchAngle / DEG,
    toInputs: (v, i) => {
      i.launchAngle = v * DEG;
    },
    format: (v) => `${v.toFixed(0)}°`,
  },
  {
    id: 'stretch',
    group: 'launch',
    min: 8,
    max: 26,
    step: 0.5,
    unit: 'cm',
    fromDefault: (i) => i.stretch * 100,
    toInputs: (v, i) => {
      i.stretch = v / 100;
    },
    format: (v) => `${v.toFixed(1)} cm`,
  },
  {
    id: 'bank',
    group: 'launch',
    min: -45,
    max: 45,
    step: 1,
    unit: '°',
    fromDefault: (i) => (i.bankAngle ?? 0) / DEG,
    toInputs: (v, i) => {
      i.bankAngle = v * DEG;
    },
    format: (v) => `${v > 0 ? '+' : ''}${v.toFixed(0)}°`,
  },
];

