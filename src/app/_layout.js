import React from "react";
import {Slot} from "expo-router";
import App from "../../Planner";
import { SheetBackProvider } from "../../motion";
export default function Layout(){return <SheetBackProvider><Slot/><App/></SheetBackProvider>}
