import { create } from "zustand";

export const useBromoTrip = create(() => ({ vehicleId: null as string | null, panorama: false }));
