"use client";

import { useUser } from "@clerk/nextjs";
import { UserDetailContext } from "@/context/UserDetailContext";
import { isClerkConfigured } from "@/lib/clerk-config";
import axios from "axios";
import React, { useEffect, useState } from "react";

function ClerkBackedProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const [userDetail, setUserDetail] = useState<Record<string, unknown> | null>(
    null
  );

  useEffect(() => {
    if (user) {
      axios
        .post("/api/users", {})
        .then((res) => setUserDetail(res.data?.user ?? null))
        .catch(() => {});
    }
  }, [user]);

  return (
    <UserDetailContext.Provider value={{ userDetail, setUserDetail }}>
      <div>{children}</div>
    </UserDetailContext.Provider>
  );
}

function LocalPreviewProvider({ children }: { children: React.ReactNode }) {
  const [userDetail, setUserDetail] = useState<Record<string, unknown>>({
    id: 0,
    name: "Local Preview",
    email: "preview@mir-n.com",
    credits: 1000,
    isPreview: true,
  });

  return (
    <UserDetailContext.Provider value={{ userDetail, setUserDetail }}>
      <div>{children}</div>
    </UserDetailContext.Provider>
  );
}

export default function Provider({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  if (!isClerkConfigured()) {
    return <LocalPreviewProvider>{children}</LocalPreviewProvider>;
  }
  return <ClerkBackedProvider>{children}</ClerkBackedProvider>;
}
