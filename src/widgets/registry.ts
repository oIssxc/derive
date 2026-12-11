/**
 * Lesson widgets available in every MDX lesson by name (no import needed).
 * Each widget is lazy-loaded, so heavy libraries (Mafs, three.js) only load
 * on lessons that use them. To add one, see docs/AUTHORING.md → "Lesson widgets".
 */
import { lazy, Suspense, type ComponentType } from 'react';
import { createElement } from 'react';
import { WidgetErrorBoundary } from './WidgetErrorBoundary';

function lazyWidget<P extends object>(name: string, load: () => Promise<{ default: ComponentType<P> }>): ComponentType<P> {
  const L = lazy(load);
  const Wrapped = (props: P) =>
    createElement(
      WidgetErrorBoundary,
      { name },
      createElement(
        Suspense,
        { fallback: createElement('div', { className: 'my-7 h-72 animate-pulse rounded-2xl border border-line bg-panel' }) },
        createElement(L as unknown as ComponentType<P>, props),
      ),
    );
  Wrapped.displayName = name;
  return Wrapped;
}

export const WIDGETS = {
  RiemannExplorer: lazyWidget('RiemannExplorer', () => import('./RiemannExplorer')),
  ImproperExplorer: lazyWidget('ImproperExplorer', () => import('./ImproperExplorer')),
  TrigSubTriangle: lazyWidget('TrigSubTriangle', () => import('./TrigSubTriangle')),
  IbpPicture: lazyWidget('IbpPicture', () => import('./IbpPicture')),
  PartialFractionsPlot: lazyWidget('PartialFractionsPlot', () => import('./PartialFractionsPlot')),
  AreaBetweenCurves: lazyWidget('AreaBetweenCurves', () => import('./AreaBetweenCurves')),
  SolidOfRevolution: lazyWidget('SolidOfRevolution', () => import('./SolidOfRevolution')),
  CrossSectionSolid: lazyWidget('CrossSectionSolid', () => import('./CrossSectionSolid')),
  WorkAsArea: lazyWidget('WorkAsArea', () => import('./WorkAsArea')),
  LimitExplorer: lazyWidget('LimitExplorer', () => import('./LimitExplorer')),
  AsymptoteExplorer: lazyWidget('AsymptoteExplorer', () => import('./AsymptoteExplorer')),
  IvtBisection: lazyWidget('IvtBisection', () => import('./IvtBisection')),
  SecantTangent: lazyWidget('SecantTangent', () => import('./SecantTangent')),
  DerivativePlotter: lazyWidget('DerivativePlotter', () => import('./DerivativePlotter')),
  ChainRule: lazyWidget('ChainRule', () => import('./ChainRule')),
  ImplicitTangent: lazyWidget('ImplicitTangent', () => import('./ImplicitTangent')),
  SlidingLadder: lazyWidget('SlidingLadder', () => import('./SlidingLadder')),
  LinearApprox: lazyWidget('LinearApprox', () => import('./LinearApprox')),
  MeanValue: lazyWidget('MeanValue', () => import('./MeanValue')),
  CurveAnatomy: lazyWidget('CurveAnatomy', () => import('./CurveAnatomy')),
  NewtonsMethod: lazyWidget('NewtonsMethod', () => import('./NewtonsMethod')),
  OpenBox: lazyWidget('OpenBox', () => import('./OpenBox')),
  Accumulation: lazyWidget('Accumulation', () => import('./Accumulation')),
  SubmergedPlate: lazyWidget('SubmergedPlate', () => import('./SubmergedPlate')),
  CentroidExplorer: lazyWidget('CentroidExplorer', () => import('./CentroidExplorer')),
  RmsExplorer: lazyWidget('RmsExplorer', () => import('./RmsExplorer')),
  PdfExplorer: lazyWidget('PdfExplorer', () => import('./PdfExplorer')),
  SlopeField: lazyWidget('SlopeField', () => import('./SlopeField')),
  PhasePlane: lazyWidget('PhasePlane', () => import('./PhasePlane')),
  ParametricTracer: lazyWidget('ParametricTracer', () => import('./ParametricTracer')),
  PolarGrapher: lazyWidget('PolarGrapher', () => import('./PolarGrapher')),
  ConicExplorer: lazyWidget('ConicExplorer', () => import('./ConicExplorer')),
  PartialSums: lazyWidget('PartialSums', () => import('./PartialSums')),
  QuadraticExplorer: lazyWidget('QuadraticExplorer', () => import('./QuadraticExplorer')),
  SinusoidExplorer: lazyWidget('SinusoidExplorer', () => import('./SinusoidExplorer')),
  TaylorExplorer: lazyWidget('TaylorExplorer', () => import('./TaylorExplorer')),
  UnitCircle: lazyWidget('UnitCircle', () => import('./UnitCircle')),
  VectorSum: lazyWidget('VectorSum', () => import('./VectorSum')),
  MotionGraphs: lazyWidget('MotionGraphs', () => import('./MotionGraphs')),
  VectorAdder: lazyWidget('VectorAdder', () => import('./VectorAdder')),
  ProjectileLab: lazyWidget('ProjectileLab', () => import('./ProjectileLab')),
  InclineLab: lazyWidget('InclineLab', () => import('./InclineLab')),
  CircularMotion: lazyWidget('CircularMotion', () => import('./CircularMotion')),
  DragFall: lazyWidget('DragFall', () => import('./DragFall')),
  EnergyLandscape: lazyWidget('EnergyLandscape', () => import('./EnergyLandscape')),
  CollisionLab: lazyWidget('CollisionLab', () => import('./CollisionLab')),
  RollingRace: lazyWidget('RollingRace', () => import('./RollingRace')),
  OrbitLab: lazyWidget('OrbitLab', () => import('./OrbitLab')),
  Oscillator: lazyWidget('Oscillator', () => import('./Oscillator')),
  PendulumLab: lazyWidget('PendulumLab', () => import('./PendulumLab')),
  WaveLab: lazyWidget('WaveLab', () => import('./WaveLab')),
  DopplerLab: lazyWidget('DopplerLab', () => import('./DopplerLab')),
  VenturiTube: lazyWidget('VenturiTube', () => import('./VenturiTube')),
  PoleZeroExplorer: lazyWidget('PoleZeroExplorer', () => import('./PoleZeroExplorer')),
  SurfacePlot: lazyWidget('SurfacePlot', () => import('./SurfacePlot')),
  VectorField2D: lazyWidget('VectorField2D', () => import('./VectorField2D')),
  CharRoots: lazyWidget('CharRoots', () => import('./CharRoots')),
  DrivenOscillator: lazyWidget('DrivenOscillator', () => import('./DrivenOscillator')),
  FourierSeriesBuilder: lazyWidget('FourierSeriesBuilder', () => import('./FourierSeriesBuilder')),
  LinearPhasePortrait: lazyWidget('LinearPhasePortrait', () => import('./LinearPhasePortrait')),
  NonlinearPhasePortrait: lazyWidget('NonlinearPhasePortrait', () => import('./NonlinearPhasePortrait')),
  PhaseLine: lazyWidget('PhaseLine', () => import('./PhaseLine')),
  HeatRod: lazyWidget('HeatRod', () => import('./HeatRod')),
  OdeMethodsCompare: lazyWidget('OdeMethodsCompare', () => import('./OdeMethodsCompare')),
  StringModes: lazyWidget('StringModes', () => import('./StringModes')),
  FieldLines: lazyWidget('FieldLines', () => import('./FieldLines')),
  LineChargeField: lazyWidget('LineChargeField', () => import('./LineChargeField')),
  CapacitorLab: lazyWidget('CapacitorLab', () => import('./CapacitorLab')),
  ChargedParticle: lazyWidget('ChargedParticle', () => import('./ChargedParticle')),
  BFieldExplorer: lazyWidget('BFieldExplorer', () => import('./BFieldExplorer')),
  FaradayLoop: lazyWidget('FaradayLoop', () => import('./FaradayLoop')),
  CircuitTransient: lazyWidget('CircuitTransient', () => import('./CircuitTransient')),
  PhasorRLC: lazyWidget('PhasorRLC', () => import('./PhasorRLC')),
  EMWave: lazyWidget('EMWave', () => import('./EMWave')),
  SnellLab: lazyWidget('SnellLab', () => import('./SnellLab')),
  ThinLens: lazyWidget('ThinLens', () => import('./ThinLens')),
  DoubleSlit: lazyWidget('DoubleSlit', () => import('./DoubleSlit')),
  Polarizer: lazyWidget('Polarizer', () => import('./Polarizer')),
  AliasingDemo: lazyWidget('AliasingDemo', () => import('./AliasingDemo')),
  ZPlaneExplorer: lazyWidget('ZPlaneExplorer', () => import('./ZPlaneExplorer')),
  ConvolutionSlider: lazyWidget('ConvolutionSlider', () => import('./ConvolutionSlider')),
  BodeExplorer: lazyWidget('BodeExplorer', () => import('./BodeExplorer')),
};
