// DEMO DATA — clearly fake CDC centres in Hyderabad. Phone numbers are deliberately unreal (040-0000-00xx).
// One centre is unverified and one session is expired, so later phases can test that both are hidden.
import type { SessionMode, SessionType } from "@prisma/client";

export interface DemoSession {
  type: SessionType;
  title: string;
  ageMinMonths: number;
  ageMaxMonths: number;
  days: string[];
  startTime: string;
  endTime: string;
  mode: SessionMode;
  languages: string[];
  feeText?: string;
  seats?: number;
  expired?: boolean;
}

export interface DemoCentre {
  name: string;
  address: string;
  area: string;
  lat: number;
  lng: number;
  phone: string;
  languages: string[];
  verified: boolean;
  sessions: DemoSession[];
}

export const CENTRES: DemoCentre[] = [
  {
    name: "Demo CDC Kukatpally",
    address: "Demo address, KPHB Colony, Kukatpally",
    area: "Kukatpally",
    lat: 17.4948,
    lng: 78.3996,
    phone: "040-0000-0001",
    languages: ["en", "te", "hi"],
    verified: true,
    sessions: [
      { type: "speech", title: "Speech play group (demo)", ageMinMonths: 18, ageMaxMonths: 60, days: ["mon", "wed", "fri"], startTime: "10:00", endTime: "11:00", mode: "in_person", languages: ["te", "en"], feeText: "₹300 per session (demo)", seats: 6 },
      { type: "behaviour", title: "Behaviour support for parents (demo)", ageMinMonths: 24, ageMaxMonths: 96, days: ["sat"], startTime: "11:00", endTime: "12:30", mode: "in_person", languages: ["te", "hi", "en"], feeText: "Free (demo)", seats: 12 },
      { type: "assessment", title: "Development check-in (demo)", ageMinMonths: 12, ageMaxMonths: 72, days: ["tue", "thu"], startTime: "09:30", endTime: "12:30", mode: "in_person", languages: ["te", "en"], feeText: "₹500 (demo)" },
    ],
  },
  {
    name: "Demo CDC Madhapur",
    address: "Demo address, Hitech City Road, Madhapur",
    area: "Madhapur",
    lat: 17.4483,
    lng: 78.3915,
    phone: "040-0000-0002",
    languages: ["en", "hi", "te"],
    verified: true,
    sessions: [
      { type: "occupational", title: "Play and movement group (demo)", ageMinMonths: 24, ageMaxMonths: 84, days: ["tue", "thu"], startTime: "16:00", endTime: "17:00", mode: "in_person", languages: ["en", "hi"], feeText: "₹400 per session (demo)", seats: 8 },
      { type: "parent_training", title: "Everyday routines workshop (demo)", ageMinMonths: 0, ageMaxMonths: 96, days: ["sun"], startTime: "10:00", endTime: "12:00", mode: "online", languages: ["en", "hi"], feeText: "Free (demo)" },
    ],
  },
  {
    name: "Demo CDC Ameerpet",
    address: "Demo address, Main Road, Ameerpet",
    area: "Ameerpet",
    lat: 17.4375,
    lng: 78.4482,
    phone: "040-0000-0003",
    languages: ["te", "hi"],
    verified: true,
    sessions: [
      { type: "speech", title: "Talking together (demo)", ageMinMonths: 24, ageMaxMonths: 72, days: ["mon", "thu"], startTime: "17:00", endTime: "18:00", mode: "in_person", languages: ["te", "hi"], feeText: "₹250 per session (demo)", seats: 5 },
      { type: "group_play", title: "Saturday play circle (demo)", ageMinMonths: 18, ageMaxMonths: 60, days: ["sat"], startTime: "09:00", endTime: "10:00", mode: "in_person", languages: ["te"], feeText: "₹150 (demo)", seats: 10 },
      { type: "special_education", title: "Learning through play (demo, expired)", ageMinMonths: 36, ageMaxMonths: 96, days: ["wed"], startTime: "10:00", endTime: "11:30", mode: "in_person", languages: ["te"], expired: true },
    ],
  },
  {
    name: "Demo CDC Secunderabad",
    address: "Demo address, SP Road, Secunderabad",
    area: "Secunderabad",
    lat: 17.4399,
    lng: 78.4983,
    phone: "040-0000-0004",
    languages: ["en", "te"],
    verified: true,
    sessions: [
      { type: "physio", title: "Movement and balance (demo)", ageMinMonths: 12, ageMaxMonths: 72, days: ["mon", "wed"], startTime: "11:00", endTime: "12:00", mode: "in_person", languages: ["en", "te"], feeText: "₹450 per session (demo)", seats: 4 },
      { type: "behaviour", title: "Calm-down skills for families (demo)", ageMinMonths: 24, ageMaxMonths: 96, days: ["fri"], startTime: "18:00", endTime: "19:00", mode: "online", languages: ["en", "te"], feeText: "₹200 (demo)" },
    ],
  },
  {
    name: "Demo CDC Gachibowli",
    address: "Demo address, Old Mumbai Highway, Gachibowli",
    area: "Gachibowli",
    lat: 17.4401,
    lng: 78.3489,
    phone: "040-0000-0005",
    languages: ["en", "hi"],
    verified: true,
    sessions: [
      { type: "assessment", title: "Development check-in (demo)", ageMinMonths: 12, ageMaxMonths: 96, days: ["sat"], startTime: "10:00", endTime: "13:00", mode: "in_person", languages: ["en", "hi"], feeText: "₹600 (demo)" },
      { type: "occupational", title: "Fine-motor fun (demo)", ageMinMonths: 30, ageMaxMonths: 84, days: ["wed", "fri"], startTime: "15:30", endTime: "16:30", mode: "in_person", languages: ["en"], feeText: "₹400 per session (demo)", seats: 6 },
    ],
  },
  {
    name: "Demo CDC LB Nagar",
    address: "Demo address, Ring Road, LB Nagar",
    area: "LB Nagar",
    lat: 17.3457,
    lng: 78.5522,
    phone: "040-0000-0006",
    languages: ["te"],
    verified: false, // unverified: must never appear in search results
    sessions: [
      { type: "speech", title: "Speech group (demo, unverified centre)", ageMinMonths: 24, ageMaxMonths: 72, days: ["tue"], startTime: "10:00", endTime: "11:00", mode: "in_person", languages: ["te"] },
    ],
  },
];
