export const motions = {
  Idle: "Diam",
  T: "T-Pose",
  Down: "Lengan turun",
  Elbow: "Siku 90°",
  Walk: "Jalan",
  Run: "Lari",
  Jump: "Lompat",
  Wave: "Sapa",
  Sit: "Duduk",
  RideBike: "Naik motor",
  RideDrive: "Menyetir",
  RideMount: "Menunggang",
  CarryBox: "Membawa",
  Swim: "Berenang",
  Drink: "Minum",
  Laugh: "Tertawa",
};
export type Motion = keyof typeof motions;
