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
};
