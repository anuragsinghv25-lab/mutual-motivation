'use client';

import { createContext, useContext } from 'react';

/** True when a signed-in person has no companion yet (Momo/Mimi keeps them company). */
export const SoloContext = createContext(false);
export const useSolo = () => useContext(SoloContext);

/** Opens the "Choose your companion" sheet from anywhere (e.g. Share progress). */
export interface ChooserState {
  open: () => void;
  /** A companion request you sent that is still waiting, e.g. "@neha". */
  waitingFor: string | null;
}
export const ChooserContext = createContext<ChooserState>({ open: () => {}, waitingFor: null });
export const useChooser = () => useContext(ChooserContext);
