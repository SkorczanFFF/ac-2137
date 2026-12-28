import { CustomBlending, OneFactor, SrcAlphaFactor, ZeroFactor } from 'three';

const keepAlpha = { blending: CustomBlending, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor };

export const solid = { ...keepAlpha, blendSrc: OneFactor, blendDst: ZeroFactor };
export const glowing = { ...keepAlpha, blendSrc: SrcAlphaFactor, blendDst: OneFactor, transparent: true, depthWrite: false };
