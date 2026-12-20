import { lazy } from 'react'

// Keep these at module scope so switching tabs reuses the loaded components.
export const Studio = lazy(() => import('./studio.tsx').then((m) => ({ default: m.Studio })))
export const NewArt = lazy(() => import('./studio.tsx').then((m) => ({ default: m.NewArt })))
export const EffectStudio = lazy(() =>
  import('./effect-studio.tsx').then((m) => ({ default: m.EffectStudio })),
)
export const NewEffect = lazy(() => import('./effect-studio.tsx').then((m) => ({ default: m.NewEffect })))
export const KitStudio = lazy(() => import('./kit-studio.tsx').then((m) => ({ default: m.KitStudio })))
export const AssetLibrary = lazy(() =>
  import('./asset-library.tsx').then((m) => ({ default: m.AssetLibrary })),
)
export const AssetLinks = lazy(() => import('./asset-library.tsx').then((m) => ({ default: m.AssetLinks })))
export const NewKit = lazy(() => import('./asset-library.tsx').then((m) => ({ default: m.NewKit })))
export const AtlasExport = lazy(() => import('./atlas-export.tsx').then((m) => ({ default: m.AtlasExport })))
