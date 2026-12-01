"use client";

import * as React from "react";
import { Plus, Phone, Mail, Users, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { useWorkspaceStore, type WorkspaceStaff } from "@/lib/workspace-store";

export default function StaffPage() {
  const { toast } = useToast();
  const { staff, projects, sites, addStaff, deleteStaff } = useWorkspaceStore();

  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("ALL");
  const [modalOpen, setModalOpen] = React.useState(false);

  const [name, setName] = React.useState("");
  const [designation, setDesignation] = React.useState("");
  const [organisation, setOrganisation] = React.useState("");
  const [orgType, setOrgType] =
    React.useState<WorkspaceStaff["organisationType"]>("CONSULTANT");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [projectId, setProjectId] = React.useState("");
  const [siteId, setSiteId] = React.useState("");
  const [duties, setDuties] = React.useState("");

  const filtered = staff.filter((s) => {
    const matchesSearch =
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.designation.toLowerCase().includes(search.toLowerCase());
    const matchesType = typeFilter === "ALL" || s.organisationType === typeFilter;
    return matchesSearch && matchesType;
  });

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const created = addStaff({
      name: name.trim(),
      designation: designation.trim() || "Site Staff",
      organisation: organisation.trim() || "Own Organisation",
      organisationType: orgType,
      phone: phone.trim(),
      email: email.trim(),
      projectId,
      siteId,
      duties: duties.trim(),
      status: "ACTIVE",
    });

    await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: created.name,
        designation: created.designation,
        organisation: created.organisation,
        organisationType: created.organisationType,
        phone: created.phone || undefined,
        email: created.email || undefined,
      }),
    }).catch(() => undefined);

    toast({
      type: "success",
      title: "Staff member added",
      description: `${created.name} has been added to your staff directory.`,
    });

    setModalOpen(false);
    setName("");
    setDesignation("");
    setOrganisation("");
    setPhone("");
    setEmail("");
    setDuties("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff Members</h1>
          <p className="mt-1 text-sm text-slate-500">
            Add your own engineers, supervisors, and foremen and assign them to sites
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Staff Member
        </Button>
      </div>

      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2">
          <Input
            placeholder="Search by staff name or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={[
              { value: "ALL", label: "All Types" },
              { value: "CLIENT", label: "Client / Owner" },
              { value: "CONSULTANT", label: "Consultant" },
              { value: "CONTRACTOR", label: "Contractor" },
            ]}
          />
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No staff members added yet"
          description="Add your staff members with their name, designation, and assigned site."
          action={{
            label: "Add Staff Member",
            onClick: () => setModalOpen(true),
          }}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Staff Register ({filtered.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Organisation</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Assigned Project / Site</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((member) => {
                  const proj = projects.find((p) => p.id === member.projectId);
                  const site = sites.find((s) => s.id === member.siteId);
                  return (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar name={member.name} size="sm" />
                          <div>
                            <p className="font-medium text-slate-900">
                              {member.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {member.designation}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{member.organisation}</p>
                        <Badge variant="outline" className="mt-0.5 text-[10px]">
                          {member.organisationType}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        <div className="flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {member.phone || "--"}
                        </div>
                        <div className="flex items-center gap-1">
                          <Mail className="h-3 w-3" /> {member.email || "--"}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        {site ? `${proj?.name ? `${proj.name} · ` : ""}${site.name}` : proj?.name || "Unassigned"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="success">{member.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <button
                          type="button"
                          onClick={() => deleteStaff(member.id)}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Remove staff"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Staff Member</DialogTitle>
            <DialogDescription>
              Enter the staff member&apos;s name, role, and site assignment.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddStaff} className="space-y-4 p-6">
            <Input
              label="Staff Member Name *"
              placeholder="Enter full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Role / Designation *"
                placeholder="e.g. Site Engineer"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                required
              />
              <Select
                label="Type"
                value={orgType}
                onChange={(e) =>
                  setOrgType(e.target.value as WorkspaceStaff["organisationType"])
                }
                options={[
                  { value: "CONSULTANT", label: "Consultant" },
                  { value: "CONTRACTOR", label: "Contractor" },
                  { value: "CLIENT", label: "Client" },
                ]}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Assign Project"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                options={[
                  { value: "", label: "Optional: Select project" },
                  ...projects.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
              <Select
                label="Assign Site"
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                options={[
                  { value: "", label: "Optional: Select site" },
                  ...sites.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
            </div>

            <Input
              label="Company / Organisation"
              placeholder="Optional company name"
              value={organisation}
              onChange={(e) => setOrganisation(e.target.value)}
            />

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Phone"
                placeholder="Optional phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Input
                label="Email"
                type="email"
                placeholder="Optional email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <DialogFooter className="p-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Staff Member</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
