"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { Shield, CreditCard, Bell, Building2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SUBSCRIPTION_PLANS } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

export default function SettingsPage() {
  const { data: session } = useSession();
  const { toast } = useToast();

  const [name, setName] = React.useState(session?.user?.name || "");
  const [phone, setPhone] = React.useState("");
  const [orgName, setOrgName] = React.useState(session?.user?.tenantName || "");
  const [primaryColor, setPrimaryColor] = React.useState("#ea580c");
  const [twoFactor, setTwoFactor] = React.useState(false);

  const [notifPrefs, setNotifPrefs] = React.useState({
    missingDpr: true,
    approvals: true,
    milestones: true,
    overrunAlerts: true,
    suspiciousAttendance: true,
    weeklySummary: false,
  });

  const handleSave = (section: string) => {
    toast({
      type: "success",
      title: `${section} settings saved`,
      description: "Your preferences have been updated.",
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your profile, organisation branding, subscription billing, and security
        </p>
      </div>

      <Tabs defaultValue="profile">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="organisation">Organisation</TabsTrigger>
          <TabsTrigger value="subscription">Subscription &amp; Billing</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-orange-600" />
                User Profile
              </CardTitle>
              <CardDescription>Personal details and contact info</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 max-w-lg">
              <Input
                label="Full Name"
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                label="Email Address"
                value={session?.user?.email || "Not signed in"}
                disabled
              />
              <Input
                label="Phone Number"
                placeholder="+92-300-0000000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Button onClick={() => handleSave("Profile")}>Save Profile</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="organisation">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-orange-600" />
                Organisation &amp; Report Branding
              </CardTitle>
              <CardDescription>
                Applied to PDF/Excel exports and tenant workspace headers
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 max-w-lg">
              <Input
                label="Organisation Name"
                placeholder="Your company or organisation name"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
              />
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Report Header Accent Color
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-10 w-16 cursor-pointer rounded border border-gray-300"
                  />
                  <span className="font-mono text-sm text-slate-600">{primaryColor}</span>
                </div>
              </div>
              <Button onClick={() => handleSave("Organisation")}>
                Save Branding
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscription" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-orange-600" />
                Current Plan
              </CardTitle>
              <CardDescription>
                Stripe &amp; Local Pakistan Billing (Bank Invoice / JazzCash / Easypaisa)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-orange-200 bg-orange-50/70 p-4">
                <div>
                  <Badge variant="default">FREE TRIAL · 14 DAYS</Badge>
                  <h3 className="mt-2 text-lg font-bold text-slate-900">
                    Active Multi-Tenant Workspace
                  </h3>
                </div>
                <Button
                  onClick={() =>
                    toast({
                      type: "info",
                      title: "Billing portal ready",
                      description: "Connect Stripe or request local PKR invoice.",
                    })
                  }
                >
                  Upgrade Plan
                </Button>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {(["STANDARD", "PROFESSIONAL", "ENTERPRISE"] as const).map((key) => {
                  const plan = SUBSCRIPTION_PLANS[key];
                  return (
                    <Card key={key}>
                      <CardContent className="space-y-2 p-4">
                        <h4 className="font-semibold text-slate-900">{plan.name}</h4>
                        <p className="text-xl font-bold text-orange-600">
                          {formatCurrency(plan.priceMonthly)} / mo
                        </p>
                        <ul className="space-y-1 text-xs text-slate-600">
                          <li>
                            Projects:{" "}
                            {plan.maxProjects === -1 ? "Unlimited" : plan.maxProjects}
                          </li>
                          <li>
                            Users: {plan.maxUsers === -1 ? "Unlimited" : plan.maxUsers}
                          </li>
                          <li>AI Credits: {plan.aiCredits}/mo</li>
                        </ul>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-orange-600" />
                Notification Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 max-w-lg">
              {(
                [
                  ["missingDpr", "Missing DPR deadline alerts"],
                  ["approvals", "DPR & progress approval requests"],
                  ["milestones", "Milestone due & overdue alerts"],
                  ["overrunAlerts", "BOQ quantity overrun alerts"],
                  ["suspiciousAttendance", "Geofence & anti-spoofing flags"],
                  ["weeklySummary", "Weekly AI-compiled digest"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3 cursor-pointer"
                >
                  <span className="text-sm font-medium text-slate-800">{label}</span>
                  <input
                    type="checkbox"
                    checked={notifPrefs[key]}
                    onChange={(e) =>
                      setNotifPrefs((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-gray-300 text-orange-600 accent-orange-600"
                  />
                </label>
              ))}
              <Button onClick={() => handleSave("Notification")}>
                Save Preferences
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-orange-600" />
                Security &amp; 2FA
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 max-w-lg">
              <label className="flex items-center justify-between rounded-lg border border-slate-200 p-4 cursor-pointer">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Two-Factor Authentication (2FA)
                  </p>
                  <p className="text-xs text-slate-500">
                    Require OTP verification on new devices
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={twoFactor}
                  onChange={(e) => setTwoFactor(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-orange-600 accent-orange-600"
                />
              </label>
              <Button onClick={() => handleSave("Security")}>
                Update Security Settings
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
