"use client";

import * as React from "react";
import * as XLSX from "xlsx";
import { useDropzone } from "react-dropzone";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  FolderTree,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/utils";
import { useWorkspaceStore } from "@/lib/workspace-store";
import { flushWorkspaceSync } from "@/lib/cloud-sync";

interface ParsedItem {
  itemNo: string;
  description: string;
  unit: string;
  quantity: number;
  rate: number;
  amount: number;
  section: string;
  warnings: string[];
}

interface WBSNodeUI {
  id: string;
  code: string;
  name: string;
  type: "PROJECT" | "PACKAGE" | "SECTION" | "ACTIVITY";
  weight: number;
  amount: number;
  children?: WBSNodeUI[];
}

export default function BOQPage() {
  const { toast } = useToast();
  const { projects, boqItems, setProjectBOQItems } = useWorkspaceStore();

  const [selectedProject, setSelectedProject] = React.useState("");
  const activeProject = selectedProject || projects[0]?.id || "";
  const [quickItemNo, setQuickItemNo] = React.useState("");
  const [quickDesc, setQuickDesc] = React.useState("");
  const [quickUnit, setQuickUnit] = React.useState("m3");
  const [quickQty, setQuickQty] = React.useState("");
  const [quickRate, setQuickRate] = React.useState("");
  const [step, setStep] = React.useState<1 | 2 | 3 | 4 | 5>(1);
  const [fileName, setFileName] = React.useState<string>("");
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [rawRows, setRawRows] = React.useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = React.useState({
    itemNo: "",
    description: "",
    unit: "",
    quantity: "",
    rate: "",
    amount: "",
  });
  const [reviewedItems, setReviewedItems] = React.useState<ParsedItem[]>([]);
  const [wbsTree, setWbsTree] = React.useState<WBSNodeUI[]>([]);
  const [expandedNodes, setExpandedNodes] = React.useState<Record<string, boolean>>({});
  const [selectedNodeId, setSelectedNodeId] = React.useState<string>("");
  const [parsingFile, setParsingFile] = React.useState(false);

  const onDrop = React.useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;
      setFileName(file.name);
      setParsingFile(true);

      try {
        const isPdf =
          file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

        if (isPdf) {
          const fd = new FormData();
          fd.append("file", file);
          const res = await fetch("/api/boq/parse-pdf", { method: "POST", body: fd });
          const json = await res.json().catch(() => ({}));
          if (!res.ok) {
            toast({
              type: "error",
              title: "Could not parse BOQ PDF",
              description:
                json.error ||
                (res.status === 401
                  ? "Please sign in with your email first."
                  : "Failed to read PDF file."),
            });
            return;
          }

          const cols: string[] = json.data?.headers || [
            "Item No",
            "Description",
            "Unit",
            "Qty",
            "Rate",
            "Amount",
          ];
          const rows: Record<string, unknown>[] = json.data?.rows || [];
          if (rows.length === 0) {
            toast({
              type: "warning",
              title: "No BOQ table rows detected in PDF",
              description:
                "Your PDF text was read, but no standard quantity/unit rows matched. Export as Excel/CSV or use the quick-add item form below.",
            });
            return;
          }

          setHeaders(cols);
          setRawRows(rows);
          setMapping({
            itemNo: "Item No",
            description: "Description",
            unit: "Unit",
            quantity: "Qty",
            rate: "Rate",
            amount: "Amount",
          });
          setStep(2);
          toast({
            type: "success",
            title: "BOQ PDF parsed",
            description: `Extracted ${rows.length} line item(s) from ${file.name}.`,
          });
          return;
        }

        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
          header: 1,
          defval: "",
        });

        let headerIdx = 0;
        for (let i = 0; i < Math.min(15, matrix.length); i++) {
          const row = matrix[i] || [];
          const nonEmpty = row.filter((c) => String(c || "").trim() !== "");
          if (nonEmpty.length >= 3) {
            headerIdx = i;
            break;
          }
        }

        const cols = (matrix[headerIdx] || []).map(
          (c, i) => String(c || "").trim() || `Col_${i + 1}`
        );
        const rows = matrix
          .slice(headerIdx + 1)
          .map((r) => {
            const obj: Record<string, unknown> = {};
            cols.forEach((h, idx) => {
              obj[h] = r[idx] ?? "";
            });
            return obj;
          })
          .filter((r) => Object.values(r).some((v) => String(v ?? "").trim() !== ""));

        const findCol = (pats: string[]) =>
          cols.find((c) => pats.some((p) => c.toLowerCase().includes(p))) || cols[0] || "";

        setHeaders(cols);
        setRawRows(rows);
        setMapping({
          itemNo: findCol(["item", "sr", "no", "code"]),
          description: findCol(["desc", "particular", "work"]),
          unit: findCol(["unit", "uom"]),
          quantity: findCol(["qty", "quant"]),
          rate: findCol(["rate", "price"]),
          amount: findCol(["amount", "total", "cost"]),
        });
        setStep(2);
        toast({
          type: "success",
          title: "BOQ parsed",
          description: `Detected ${rows.length} rows and ${cols.length} columns in ${file.name}.`,
        });
      } catch {
        toast({
          type: "error",
          title: "Parse error",
          description: "Unable to read file. Please upload a valid PDF, Excel, or CSV BOQ.",
        });
      } finally {
        setParsingFile(false);
      }
    },
    [toast]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "application/vnd.ms-excel": [".xls"],
      "text/csv": [".csv"],
    },
    maxFiles: 1,
  });

  const loadSampleBOQ = () => {
    const sampleCols = ["Item No", "Description", "Unit", "Qty", "Rate", "Amount"];
    const sampleRows = [
      { "Item No": "1.1", Description: "Excavation in ordinary soil for foundations", Unit: "m3", Qty: 1000, Rate: 800, Amount: 800000 },
      { "Item No": "2.1", Description: "PCC 1:4:8 lean concrete under footings", Unit: "m3", Qty: 200, Rate: 14000, Amount: 2800000 },
      { "Item No": "2.2", Description: "RCC 1:2:4 in columns, beams and slabs", Unit: "m3", Qty: 500, Rate: 28000, Amount: 14000000 },
      { "Item No": "3.1", Description: "Brick masonry 1:4 cement mortar", Unit: "m3", Qty: 400, Rate: 18000, Amount: 7200000 },
    ];
    setFileName("sample-civil-boq.xlsx");
    setHeaders(sampleCols);
    setRawRows(sampleRows);
    setMapping({
      itemNo: "Item No",
      description: "Description",
      unit: "Unit",
      quantity: "Qty",
      rate: "Rate",
      amount: "Amount",
    });
    setStep(2);
  };

  const buildReviewItems = () => {
    const seen = new Set<string>();
    const items: ParsedItem[] = rawRows
      .filter((r) => String(r[mapping.description] || "").trim() !== "")
      .map((r, idx) => {
        const itemNo = String(r[mapping.itemNo] || `ITEM-${idx + 1}`).trim();
        const description = String(r[mapping.description] || "").trim();
        const unit = String(r[mapping.unit] || "").trim();
        const quantity = Number(r[mapping.quantity]) || 0;
        const rate = Number(r[mapping.rate]) || 0;
        const amount = Number(r[mapping.amount]) || quantity * rate;

        const warnings: string[] = [];
        if (!unit) warnings.push("Missing unit");
        if (quantity <= 0) warnings.push("Zero/negative qty");
        if (quantity > 0 && rate > 0 && Math.abs(quantity * rate - amount) > 1) {
          warnings.push("Rate × Qty ≠ Amount");
        }
        if (seen.has(itemNo)) warnings.push("Duplicate item no");
        seen.add(itemNo);

        const d = description.toLowerCase();
        const section = d.includes("excav")
          ? "Earthwork"
          : d.includes("concrete") || d.includes("pcc") || d.includes("rcc")
            ? "Concrete"
            : d.includes("brick") || d.includes("mason")
              ? "Masonry"
              : "Finishes";

        return {
          itemNo,
          description,
          unit: unit || "LS",
          quantity,
          rate,
          amount,
          section,
          warnings,
        };
      });

    setReviewedItems(items);
    setStep(4);
  };

  const commitBoqToWbs = () => {
    const total = reviewedItems.reduce((s, i) => s + i.amount, 0);
    const sections = new Map<string, ParsedItem[]>();
    reviewedItems.forEach((item) => {
      const list = sections.get(item.section) || [];
      list.push(item);
      sections.set(item.section, list);
    });

    const projectObj = projects.find((p) => p.id === activeProject);
    const sectionNodes: WBSNodeUI[] = Array.from(sections.entries()).map(
      ([secName, items], idx) => {
        const secAmount = items.reduce((s, i) => s + i.amount, 0);
        return {
          id: `sec-${idx}`,
          code: `SEC-0${idx + 1}`,
          name: secName,
          type: "SECTION",
          weight: total > 0 ? Math.round((secAmount / total) * 1000) / 10 : 0,
          amount: secAmount,
          children: items.map((it, aIdx) => ({
            id: `act-${idx}-${aIdx}`,
            code: it.itemNo,
            name: it.description,
            type: "ACTIVITY",
            weight: total > 0 ? Math.round((it.amount / total) * 1000) / 10 : 0,
            amount: it.amount,
          })),
        };
      }
    );

    setWbsTree([
      {
        id: "root",
        code: projectObj?.code || "PRJ-01",
        name: projectObj?.name || "Committed Project WBS",
        type: "PROJECT",
        weight: 100,
        amount: total,
        children: sectionNodes,
      },
    ]);
    if (activeProject) {
      setProjectBOQItems(
        activeProject,
        reviewedItems.map((it) => ({
          itemNo: it.itemNo,
          description: it.description,
          section: it.section,
          unit: it.unit,
          boqQty: it.quantity,
          rate: it.rate,
          amount: it.amount,
        }))
      );
    }
    setExpandedNodes({ root: true, "sec-0": true, "sec-1": true, "sec-2": true });
    setStep(5);
    void flushWorkspaceSync();
    toast({
      type: "success",
      title: "BOQ committed & linked to DPR",
      description: `Reconciled ${reviewedItems.length} items (${formatCurrency(total)}) — now selectable in New DPR.`,
    });
  };

  const handleQuickAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !quickDesc.trim()) {
      toast({ type: "error", title: "Select a project and enter description" });
      return;
    }
    const qty = parseFloat(quickQty) || 0;
    const rate = parseFloat(quickRate) || 0;
    const existing = boqItems.filter((b) => b.projectId === activeProject);
    setProjectBOQItems(activeProject, [
      ...existing.map((b) => ({
        itemNo: b.itemNo,
        description: b.description,
        section: b.section,
        unit: b.unit,
        boqQty: b.boqQty,
        rate: b.rate,
        amount: b.amount,
      })),
      {
        itemNo: quickItemNo.trim() || `${existing.length + 1}.1`,
        description: quickDesc.trim(),
        section: "General",
        unit: quickUnit.trim() || "LS",
        boqQty: qty,
        rate,
        amount: qty * rate,
      },
    ]);
    void flushWorkspaceSync();
    toast({
      type: "success",
      title: "BOQ item added",
      description: `"${quickDesc.trim()}" is now available in the New DPR picker.`,
    });
    setQuickItemNo("");
    setQuickDesc("");
    setQuickQty("");
    setQuickRate("");
  };

  const renderTree = (nodes: WBSNodeUI[], depth = 0) =>
    nodes.map((node) => {
      const hasChildren = Boolean(node.children?.length);
      const isExpanded = expandedNodes[node.id] ?? true;
      const isSelected = selectedNodeId === node.id;

      return (
        <div key={node.id}>
          <div
            onClick={() => setSelectedNodeId(node.id)}
            style={{ paddingLeft: `${depth * 20 + 12}px` }}
            className={`flex cursor-pointer items-center justify-between rounded-lg py-2 pr-3 text-sm transition-colors ${
              isSelected ? "bg-orange-50 text-orange-900 font-medium" : "hover:bg-slate-50"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedNodes((prev) => ({
                      ...prev,
                      [node.id]: !isExpanded,
                    }));
                  }}
                  className="rounded p-0.5 text-slate-400 hover:text-slate-700"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </button>
              ) : (
                <span className="w-5" />
              )}
              <span className="rounded bg-orange-50 px-1.5 py-0.5 font-mono text-xs text-orange-700">
                {node.code}
              </span>
              <span className="truncate">{node.name}</span>
              <Badge variant="outline" className="text-[10px]">
                {node.type}
              </Badge>
            </div>
            <div className="flex items-center gap-4 shrink-0 text-xs">
              <span className="text-slate-500">{node.weight}%</span>
              <span className="font-semibold text-slate-900">
                {formatCurrency(node.amount)}
              </span>
            </div>
          </div>
          {hasChildren && isExpanded && renderTree(node.children!, depth + 1)}
        </div>
      );
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            BOQ Upload &amp; WBS Builder
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Upload your PDF, Excel, or CSV Bill of Quantities and generate a Work Breakdown Structure
          </p>
        </div>
        <div className="w-full sm:w-72">
          <Select
            value={activeProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            options={
              projects.length > 0
                ? projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))
                : [{ value: "", label: "Select or create a project" }]
            }
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <CardTitle>BOQ Column Mapping Wizard</CardTitle>
              <CardDescription>
                Step {step} of 5 ·{" "}
                {
                  [
                    "Upload BOQ File",
                    "Preview Detected Columns",
                    "Map BOQ Fields",
                    "Review Validation Warnings",
                    "Committed to WBS",
                  ][step - 1]
                }
              </CardDescription>
            </div>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <div
                  key={s}
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                    s === step
                      ? "bg-orange-600 text-white"
                      : s < step
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {s}
                </div>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {step === 1 && (
            <div className="space-y-4">
              <div
                {...getRootProps()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
                  isDragActive
                    ? "border-orange-500 bg-orange-50"
                    : "border-slate-300 hover:border-orange-400 hover:bg-orange-50/40"
                }`}
              >
                <input {...getInputProps()} />
                <Upload className="h-10 w-10 text-orange-600" />
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  {parsingFile
                    ? "Extracting BOQ table from PDF..."
                    : "Drag & drop your BOQ PDF (.pdf), Excel (.xlsx, .xls), or CSV here"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Max file size 25 MB · Supports PDF tables, Excel spreadsheets &amp; CSV
                </p>
              </div>
              <div className="flex justify-end">
                <Button variant="outline" size="sm" onClick={loadSampleBOQ}>
                  <FileSpreadsheet className="h-4 w-4 text-orange-600" />
                  Try with Generic Sample BOQ
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm text-slate-700">
                File: <span className="font-semibold">{fileName}</span> ·{" "}
                {rawRows.length} rows detected
              </p>
              <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {headers.map((h) => (
                        <TableHead key={h}>{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rawRows.slice(0, 6).map((row, idx) => (
                      <TableRow key={idx}>
                        {headers.map((h) => (
                          <TableCell key={h} className="text-xs">
                            {String(row[h] ?? "")}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button onClick={() => setStep(3)}>Continue to Column Mapping</Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                {(
                  [
                    ["itemNo", "Item Number"],
                    ["description", "Description"],
                    ["unit", "Unit (UOM)"],
                    ["quantity", "Quantity"],
                    ["rate", "Unit Rate"],
                    ["amount", "Total Amount"],
                  ] as const
                ).map(([key, label]) => (
                  <Select
                    key={key}
                    label={label}
                    value={mapping[key]}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    options={headers.map((h) => ({ value: h, label: h }))}
                  />
                ))}
              </div>
              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(2)}>
                  Back
                </Button>
                <Button onClick={buildReviewItems}>Validate &amp; Preview Items</Button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-sm">
                <span>
                  Reconciled BOQ Total:{" "}
                  <strong className="text-slate-900">
                    {formatCurrency(reviewedItems.reduce((s, i) => s + i.amount, 0))}
                  </strong>
                </span>
                <Badge variant="warning">
                  {reviewedItems.filter((i) => i.warnings.length > 0).length} item(s) flagged
                </Badge>
              </div>

              <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Section (AI)</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Validation</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reviewedItems.map((it) => (
                      <TableRow key={it.itemNo}>
                        <TableCell className="font-mono">{it.itemNo}</TableCell>
                        <TableCell>{it.description}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="gap-1">
                            <Sparkles className="h-3 w-3 text-orange-600" />
                            {it.section}
                          </Badge>
                        </TableCell>
                        <TableCell>{it.unit}</TableCell>
                        <TableCell className="text-right">{it.quantity}</TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(it.amount)}
                        </TableCell>
                        <TableCell>
                          {it.warnings.length > 0 ? (
                            <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              {it.warnings.join(", ")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> OK
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(3)}>
                  Adjust Mapping
                </Button>
                <Button onClick={commitBoqToWbs}>Approve &amp; Commit to WBS</Button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <span className="inline-flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                BOQ committed and WBS tree generated below.
              </span>
              <Button variant="outline" size="sm" onClick={() => setStep(1)}>
                Upload New Version
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderTree className="h-5 w-5 text-orange-600" />
            Work Breakdown Structure &amp; Active BOQ Items
          </CardTitle>
          <CardDescription>
            Committed BOQ items below appear directly as pickable activities in New DPR
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {activeProject && (
            <form
              onSubmit={handleQuickAddItem}
              className="grid gap-2 rounded-lg border border-orange-200 bg-orange-50/40 p-3 sm:grid-cols-6 items-end"
            >
              <Input
                label="Item #"
                placeholder="1.1"
                value={quickItemNo}
                onChange={(e) => setQuickItemNo(e.target.value)}
              />
              <div className="sm:col-span-2">
                <Input
                  label="Work Activity Description *"
                  placeholder="e.g. PCC 1:2:4 - Street 3"
                  value={quickDesc}
                  onChange={(e) => setQuickDesc(e.target.value)}
                />
              </div>
              <Input
                label="Unit"
                value={quickUnit}
                onChange={(e) => setQuickUnit(e.target.value)}
              />
              <Input
                label="BOQ Qty"
                type="number"
                placeholder="100"
                value={quickQty}
                onChange={(e) => setQuickQty(e.target.value)}
              />
              <div className="flex gap-2 items-end">
                <Input
                  label="Rate"
                  type="number"
                  placeholder="500"
                  value={quickRate}
                  onChange={(e) => setQuickRate(e.target.value)}
                />
                <Button type="submit" size="sm">
                  Add
                </Button>
              </div>
            </form>
          )}

          {wbsTree.length === 0 &&
          boqItems.filter((b) => b.projectId === activeProject).length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--st-text-secondary)]">
              No BOQ items committed yet. Upload a PDF, Excel, or CSV file or quick-add an activity above.
            </p>
          ) : wbsTree.length > 0 ? (
            renderTree(wbsTree)
          ) : (
            <div className="space-y-1.5">
              {boqItems
                .filter((b) => b.projectId === activeProject)
                .map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="rounded bg-orange-50 px-1.5 py-0.5 font-mono text-xs text-orange-700">
                        {b.itemNo}
                      </span>
                      <span className="truncate font-medium text-slate-900">
                        {b.description}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs text-slate-600">
                      {b.boqQty} {b.unit} · {formatCurrency(b.amount)}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
