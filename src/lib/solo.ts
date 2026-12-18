'use client';

import { createContext, useContext } from 'react';

/** True when a signed-in person has no companion yet (Momo/Mimi keeps them company). */
export const SoloContext = createContext(false);
export const useSolo = () => useContext(SoloContext);
