"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useWorkspaceStore } from "@/lib/workspace-store";
import { flushWorkspaceSync } from "@/lib/cloud-sync";

export default function NewProjectPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { addProject } = useWorkspaceStore();

  const [dates] = React.useState(() => {
    const start = new Date();
    const end = new Date(start.getTime() + 365 * 86400000);
    return {
      start: start.toISOString().split("T")[0],
      end: end.toISOString().split("T")[0],
    };
  });

  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [client, setClient] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [contractValue, setContractValue] = React.useState("");
  const [currency, setCurrency] = React.useState("PKR");
  const [startDate, setStartDate] = React.useState(dates.start);
  const [endDate, setEndDate] = React.useState(dates.end);
  const [scopeOfWork, setScopeOfWork] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast({ type: "error", title: "Please enter a project name" });
      return;
    }

    setSubmitting(true);
    const finalCode = code.trim() || `PRJ-${Date.now().toString().slice(-4)}`;
    const valueNum = parseFloat(contractValue) || 0;

    // Save to workspace store immediately for instant offline/preview use
    const localProject = addProject({
      name: name.trim(),
      code: finalCode,
      client: client.trim(),
      contractValue: valueNum,
      currency,
      status: "ACTIVE",
      startDate,
      endDate,
      location: location.trim(),
      scopeOfWork: scopeOfWork.trim(),
    });

    // Also persist to backend if database & session are active
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        code: finalCode,
        client: client.trim() || undefined,
        contractValue: valueNum || undefined,
        currency,
        startDate,
        endDate,
        location: location.trim() || undefined,
        scopeOfWork: scopeOfWork.trim() || undefined,
      }),
    }).catch(() => undefined);

    await flushWorkspaceSync().catch(() => undefined);

    toast({
      type: "success",
      title: "Project created",
      description: `Now you can add sites and scope of work inside "${localProject.name}".`,
    });
    setSubmitting(false);
    router.push(`/projects/${localProject.id}`);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/projects">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Add New Project</h1>
          <p className="text-sm text-slate-500">
            Enter your project details below — you can add sites right after
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Project Details</CardTitle>
            <CardDescription>Simple project setup</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Project Name *"
                placeholder="e.g. Commercial Building Phase 1"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                label="Project Code"
                placeholder="e.g. PRJ-01 (auto if blank)"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <Input
                label="Client / Owner Name"
                placeholder="Client or department name"
                value={client}
                onChange={(e) => setClient(e.target.value)}
              />
              <Input
                label="Location / City"
                placeholder="City or area"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
              <Input
                label="Contract Value"
                type="number"
                step="0.01"
                placeholder="0"
                value={contractValue}
                onChange={(e) => setContractValue(e.target.value)}
              />
              <Select
                label="Currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                options={[
                  { value: "PKR", label: "PKR (Pakistani Rupee)" },
                  { value: "USD", label: "USD (US Dollar)" },
                  { value: "AED", label: "AED (UAE Dirham)" },
                  { value: "EUR", label: "EUR (Euro)" },
                ]}
              />
              <Input
                label="Start Date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <Input
                label="Expected Completion Date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <Textarea
              label="Overall Scope of Work"
              rows={3}
              placeholder="Briefly describe what work is included in this project..."
              value={scopeOfWork}
              onChange={(e) => setScopeOfWork(e.target.value)}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Link href="/projects">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" loading={submitting}>
            <Save className="h-4 w-4" />
            Save Project
          </Button>
        </div>
      </form>
    </div>
  );
}
