"use client";
// The home: the street where shopping agents pass Eyeball's booth and choose a shop, the result
// as the headline with every agent counted along the street's bottom edge, then one idea a
// section: who gets your offer, what your offer is, who it's for, what works today.
import { Hero } from "./home/Hero";
import { Booth, Doors, Offer, Today } from "./HomeParts";

export default function Home() {
  return (
    <div className="hm">
      <Hero />
      <Booth />
      <Offer />
      <Doors />
      <Today />
    </div>
  );
}
