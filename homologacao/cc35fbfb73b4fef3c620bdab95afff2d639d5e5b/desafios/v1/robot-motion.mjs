// Shared visual entry point. Drawing and timings come from the v100 reference.
import {createV100Presenter} from './v100-presentation.mjs';
import {canCharge} from './runtime/world.mjs';
export {createV100ComponentPreview} from './v100-presentation.mjs';
export {soundMuted,toggleSound} from './v100-sound.mjs';
export function chargeControl(state){const ready=Boolean(state.floors?.[state.floor]&&canCharge(state));return {ready,label:ready?'Carregar 1 LED':'Esperar',hint:ready?'Clique para receber 1 LED. Você pode sair da estação a qualquer momento.':'Espere sem mover o robô.'};}
export function createRobotPresenter(board,options){return createV100Presenter(board,options);}
