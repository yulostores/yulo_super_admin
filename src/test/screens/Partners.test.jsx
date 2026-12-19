import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockMutation, renderScreen } from "../utils";

const m = vi.hoisted(() => ({}));

vi.mock("@/screens/AdminLayout", async () => {
  const format = await import("@/lib/format");
  const { FakeLayout } = await import("../utils");
  return { default: FakeLayout, ...format };
});
vi.mock("@/hooks/admin/useDeliveryPartners", () => ({
  useDeliveryPartner: () => ({
    data: m.partner,
    isLoading: false,
    error: null,
  }),
  useDeliveryPartners: () => ({
    data: { partners: [], total: 0, page: 1, pages: 1 },
    isLoading: false,
  }),
  usePartnerOrders: () => ({ data: { orders: [] }, isLoading: false }),
  usePayouts: () => ({ data: { rows: [] }, isLoading: false }),
  usePayoutSummary: () => ({ data: m.summary }),
  useAdjustPayout: () => m.adjust,
  useMarkOrderDelivered: () => m.markDelivered,
  useReassignOrderPartner: () => m.reassign,
  useRemoveDeliveryPartner: () => m.remove,
  useUpdateDeliveryPartner: () => m.update,
  useVerifyDeliveryPartner: () => m.verify,
  useVerifyPartnerDocument: () => m.verifyDoc,
  useRecordSecurityFee: () => m.recordFee,
  useSetSecurityFeeWaiver: () => m.setWaiver,
  useSetDocumentRequirements: () => m.setReqs,
  useMarkPayoutsPaid: () => m.markPaid,
  useDocumentReviewSummary: () => ({
    data: { toCheck: 1, rejected: 1, attention: 2, expiringSoon: 0 },
  }),
}));

import PartnerDetail from "@/screens/deliveryPartners/PartnerDetail";
import PartnersList from "@/screens/deliveryPartners/PartnersList";

beforeEach(() => {
  for (const k of [
    "adjust",
    "markDelivered",
    "reassign",
    "remove",
    "update",
    "verify",
    "verifyDoc",
    "markPaid",
    "recordFee",
    "setWaiver",
    "setReqs",
  ])
    m[k] = mockMutation();
  m.partner = {
    _id: "p1",
    fullName: "Ravi Kumar",
    status: "active",
    verificationStatus: "pending_review",
    documents: [],
    vehicle: {},
    bankDetails: {},
    createdAt: "2026-01-01T00:00:00Z",
  };
  m.summary = {
    periodStart: "2026-10-12T00:00:00Z",
    periodEnd: "2026-10-18T23:59:59Z",
    pendingPayments: 2,
    payouts: [
      { _id: "po1", partnerId: "p1", status: "pending", netPayable: 1200.5 },
      { _id: "po2", partnerId: "p2", status: "pending", netPayable: 800 },
      { _id: "po3", partnerId: "p3", status: "paid", netPayable: 999 },
    ],
  };
});

const DOC_TYPES = [
  "aadhar_card",
  "driving_license",
  "vehicle_rc",
  "insurance_document",
  "profile_photo",
];
const docs = (overrides = {}) =>
  DOC_TYPES.map((type) => ({
    type,
    url: `https://x/${type}.jpg`,
    status: overrides[type] ?? "verified",
  }));

const renderDetail = () =>
  renderScreen(<PartnerDetail />, {
    path: "/delivery-partners/:id",
    route: "/delivery-partners/p1",
  });

describe("Delivery partner — KYC approve", () => {
  beforeEach(() => {
    m.partner.documents = docs();
  });

  it("can't approve until every required document is verified (default: Aadhaar + selfie)", async () => {
    m.partner.documents = docs({ profile_photo: "pending" }).filter(
      (d) => d.type !== "aadhar_card",
    );
    renderDetail();
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(
      screen.getByText(
        /Still open: Aadhaar Card \(missing\), Profile Photo \(pending\)\./,
      ),
    ).toBeInTheDocument();
  });

  it("optional documents (licence, RC, insurance by default) don't block approval", () => {
    m.partner.documents = docs({
      insurance_document: "rejected",
      driving_license: "rejected",
    }).filter((d) => d.type !== "vehicle_rc");
    renderDetail();
    expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled();
  });

  it("follows the rider's own rules: a licence made required blocks approval", () => {
    m.partner.documents = docs({ driving_license: "rejected" });
    m.partner.requirementList = DOC_TYPES.map((type) => ({
      type,
      label: type,
      required: ["aadhar_card", "profile_photo", "driving_license"].includes(type),
      source: type === "driving_license" ? "admin" : "default",
      defaultRequired: ["aadhar_card", "profile_photo"].includes(type),
    }));
    renderDetail();
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(
      screen.getByText(/Still open: Driving License \(rejected\)\./),
    ).toBeInTheDocument();
  });

  it("required documents panel saves a per-rider choice only after confirm", async () => {
    const user = userEvent.setup();
    m.partner.verificationStatus = "approved";
    m.partner.documents = docs({ driving_license: "rejected" });
    renderDetail();
    await user.click(
      screen.getByRole("combobox", { name: "Driving License requirement" }),
    );
    await user.click(screen.getByRole("option", { name: "Required" }));
    expect(m.setReqs.mutateAsync).not.toHaveBeenCalled();
    const dialog = screen.getByRole("alertdialog", {
      name: "Make Driving License required for Ravi Kumar?",
    });
    expect(within(dialog).getByText(/3 working days/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(m.setReqs.mutateAsync).toHaveBeenCalledWith(
      { driving_license: true },
      expect.any(Object),
    );
  });

  it("approves only after confirm", async () => {
    const user = userEvent.setup();
    renderDetail();
    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(m.verify.mutateAsync).not.toHaveBeenCalled();
    expect(m.verify.mutate).not.toHaveBeenCalled();

    const dialog = screen.getByRole("alertdialog", {
      name: "Approve Ravi Kumar's KYC?",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Approve partner" }),
    );
    expect(m.verify.mutateAsync).toHaveBeenCalledWith(
      { decision: "approve", notes: undefined },
      expect.any(Object),
    );
  });

  it("does not approve when cancelled", async () => {
    const user = userEvent.setup();
    renderDetail();
    await user.click(screen.getByRole("button", { name: "Approve" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(m.verify.mutateAsync).not.toHaveBeenCalled();
  });

  it("rejects with the required reason, from the dialog only", async () => {
    const user = userEvent.setup();
    m.partner.documents = []; // only the KYC Reject button on the page
    renderDetail();
    await user.click(screen.getByRole("button", { name: /Reject/ }));
    expect(m.verify.mutateAsync).not.toHaveBeenCalled();
    const dialog = screen.getByRole("alertdialog");
    const confirm = within(dialog).getByRole("button", {
      name: "Reject partner",
    });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), "Blurred licence");
    await user.click(confirm);
    expect(m.verify.mutateAsync).toHaveBeenCalledWith(
      { decision: "reject", notes: "Blurred licence" },
      expect.any(Object),
    );
  });
});

describe("Delivery partners — clear pending rider payouts", () => {
  it("marks the unpaid payouts paid only after confirming count and total", async () => {
    const user = userEvent.setup();
    renderScreen(<PartnersList />);
    await user.click(
      screen.getByRole("button", { name: /Clear Pending Payments/ }),
    );
    expect(m.markPaid.mutateAsync).not.toHaveBeenCalled();
    expect(m.markPaid.mutate).not.toHaveBeenCalled();

    const dialog = screen.getByRole("alertdialog", {
      name: "Mark 2 rider payouts (₹2,000.50) as paid?",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Mark ₹2,000.50 paid" }),
    );
    expect(m.markPaid.mutateAsync).toHaveBeenCalledWith(
      ["po1", "po2"],
      expect.any(Object),
    );
  });

  it("marks nothing when cancelled", async () => {
    const user = userEvent.setup();
    renderScreen(<PartnersList />);
    await user.click(
      screen.getByRole("button", { name: /Clear Pending Payments/ }),
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(m.markPaid.mutateAsync).not.toHaveBeenCalled();
  });
});

describe("Delivery partner — document review", () => {
  it("rejecting a document needs a reason, which is sent", async () => {
    const user = userEvent.setup();
    m.partner.verificationStatus = "approved";
    m.partner.documents = docs();
    renderDetail();
    const rejectButtons = screen.getAllByTitle("Reject");
    await user.click(rejectButtons[0]); // Aadhaar (required by default)
    const dialog = screen.getByRole("alertdialog", {
      name: "Reject Ravi Kumar's Aadhaar Card?",
    });
    expect(
      within(dialog).getByText(/keeps working, with 3 working days/),
    ).toBeInTheDocument();
    const confirm = within(dialog).getByRole("button", {
      name: "Reject document",
    });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), "Number unreadable");
    await user.click(confirm);
    expect(m.verifyDoc.mutateAsync).toHaveBeenCalledWith(
      {
        docType: "aadhar_card",
        status: "rejected",
        reason: "Number unreadable",
      },
      expect.any(Object),
    );
  });

  it("shows the saved rejection reason", () => {
    m.partner.documents = docs({ profile_photo: "rejected" }).map((d) =>
      d.type === "profile_photo" ? { ...d, rejectionReason: "Blurry" } : d,
    );
    renderDetail();
    expect(screen.getByText("Reason: Blurry")).toBeInTheDocument();
  });
});

describe("Delivery partner — food safety fee", () => {
  it("records a cash payment only after confirm", async () => {
    const user = userEvent.setup();
    renderDetail();
    expect(screen.getByText("Unpaid")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Reference (optional)"), "R-42");
    await user.click(screen.getByRole("button", { name: "Record payment" }));
    expect(m.recordFee.mutateAsync).not.toHaveBeenCalled();
    const dialog = screen.getByRole("alertdialog", {
      name: "Record Ravi Kumar's food safety fee as paid?",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Record payment" }),
    );
    expect(m.recordFee.mutateAsync).toHaveBeenCalledWith(
      { method: "cash", reference: "R-42" },
      expect.any(Object),
    );
  });

  it("shows how it was paid", () => {
    m.partner.securityFee = {
      status: "paid",
      amountPaise: 100000,
      method: "upi",
      paidAt: "2026-12-10T05:00:00Z",
      reference: "UTR9",
    };
    renderDetail();
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.getByText(/UPI · .* · Ref UTR9/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Record payment" }),
    ).not.toBeInTheDocument();
  });

  it("bypasses the fee only after confirm, without recording a payment", async () => {
    const user = userEvent.setup();
    renderDetail();
    await user.click(screen.getByRole("button", { name: "Bypass fee" }));
    expect(m.setWaiver.mutateAsync).not.toHaveBeenCalled();
    const dialog = screen.getByRole("alertdialog", {
      name: "Bypass the food safety fee for Ravi Kumar?",
    });
    await user.click(within(dialog).getByRole("button", { name: "Bypass fee" }));
    expect(m.setWaiver.mutateAsync).toHaveBeenCalledWith(true, expect.any(Object));
    expect(m.recordFee.mutateAsync).not.toHaveBeenCalled();
  });

  it("shows a bypassed fee as waived, and can remove the bypass", async () => {
    const user = userEvent.setup();
    m.partner.securityFee = {
      status: "waived",
      waivedAt: "2026-12-20T05:00:00Z",
      waivedBy: { _id: "a1", name: "Asha" },
    };
    renderDetail();
    expect(screen.getByText("Waived")).toBeInTheDocument();
    expect(screen.queryByText("Paid")).not.toBeInTheDocument();
    expect(screen.getByText(/Bypassed by Asha/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Record payment" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove bypass" }));
    const dialog = screen.getByRole("alertdialog", {
      name: "Ask Ravi Kumar for the food safety fee again?",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Remove bypass" }),
    );
    expect(m.setWaiver.mutateAsync).toHaveBeenCalledWith(false, expect.any(Object));
  });
});
