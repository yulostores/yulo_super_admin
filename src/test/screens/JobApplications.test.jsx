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
vi.mock("@/hooks/admin/useJobApplications", () => ({
  useJobPositions: () => ({ data: m.positions }),
  useJobApplications: (params) => {
    m.listParams = params;
    return { data: m.list, isLoading: false, error: null };
  },
  useJobApplication: () => ({ data: m.app, isLoading: false, error: null }),
  useSetJobApplicationStatus: () => m.setStatus,
  useAddJobApplicationNote: () => m.addNote,
}));

vi.mock("@/hooks/admin/useApplicationFollowUp", () => ({
  useApplicationFollowUp: () => m.followUp,
}));

import JobApplicationsList from "@/screens/jobs/JobApplicationsList";
import JobApplicationDetail from "@/screens/jobs/JobApplicationDetail";

const row = {
  _id: "a1",
  applicationNumber: "YJ-000001",
  fullName: "Asha Verma",
  phone: "9876543210",
  dateOfBirth: "2000-11-23",
  age: 25,
  gender: "female",
  city: "Indore",
  department: "social_media",
  role: "influencer",
  departmentLabel: "Social Media",
  roleLabel: "Influencer",
  expectedSalaryMin: 15000,
  expectedSalaryMax: 25000,
  hasResume: true,
  status: "new",
  paid: true,
  submittedAt: "2026-11-22T04:30:00.000Z",
};

beforeEach(() => {
  m.positions = {
    departments: [
      {
        key: "social_media",
        label: "Social Media",
        roles: [{ key: "influencer", label: "Influencer" }],
      },
      { key: "sales", label: "Sales", roles: [] },
    ],
  };
  m.list = {
    applications: [row],
    total: 1,
    page: 1,
    pages: 1,
    counts: {
      pending_payment: 2,
      new: 1,
      shortlisted: 0,
      interview: 0,
      hired: 0,
      rejected: 0,
    },
  };
  m.app = {
    ...row,
    alternatePhone: null,
    currentSalary: null,
    availableFrom: "2026-12-01",
    educationLabel: "Graduate",
    experienceYears: 2,
    experience: "Reels",
    resume: { name: "asha.pdf", mimeType: "application/pdf" },
    notes: [],
    statusChangedAt: null,
    payment: {
      amountPaise: 10000,
      status: "paid",
      razorpayPaymentId: "pay_1",
      paidAt: "2026-11-22T04:30:00.000Z",
    },
  };
  m.setStatus = mockMutation();
  m.addNote = mockMutation();
  m.followUp = { call: mockMutation(), mark: mockMutation(), interest: mockMutation(), remove: mockMutation() };
});

describe("Job applications list", () => {
  it("shows the date of birth with the age, the role and the salary range", () => {
    renderScreen(<JobApplicationsList />);
    const r = screen.getByText("Asha Verma").closest("tr");
    within(r).getByText("23 Nov 2000");
    within(r).getByText("25 years");
    within(r).getByText("Influencer");
    within(r).getByText("₹15,000 – ₹25,000");
    within(r).getByText("New");
  });

  it("lists unpaid applications by default, with their own tab and count", () => {
    renderScreen(<JobApplicationsList />);
    expect(m.listParams.status).toBeUndefined();
    expect(screen.getByRole("tab", { name: /All/ })).toHaveTextContent("3");
    expect(screen.getByRole("tab", { name: /Fee unpaid/ })).toHaveTextContent(
      "2",
    );
    expect(screen.queryByLabelText("Include unpaid")).not.toBeInTheDocument();
  });

  it("filters by status tab and by position", async () => {
    const user = userEvent.setup();
    renderScreen(<JobApplicationsList />);
    await user.click(screen.getByRole("tab", { name: /Shortlisted/ }));
    expect(m.listParams.status).toBe("shortlisted");
    await user.click(screen.getByRole("tab", { name: /Fee unpaid/ }));
    expect(m.listParams.status).toBe("pending_payment");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Position" }),
      "social_media",
    );
    expect(m.listParams.department).toBe("social_media");
    expect(m.listParams.page).toBe(1);
  });
});

describe("Job application detail", () => {
  const renderDetail = () =>
    renderScreen(<JobApplicationDetail />, {
      path: "/job-applications/:id",
      route: "/job-applications/a1",
    });

  it("shows the age next to the date of birth", () => {
    renderDetail();
    screen.getByText("Age 25");
    screen.getByText("23 Nov 2000", { exact: false });
  });

  it("moves the application to shortlisted with a note", async () => {
    const user = userEvent.setup();
    renderDetail();
    await user.click(screen.getByRole("button", { name: "Shortlisted" }));
    await user.type(
      screen.getByPlaceholderText("Note with this change (optional)"),
      "Strong portfolio",
    );
    await user.click(screen.getByRole("button", { name: "Update status" }));
    expect(m.setStatus.mutateAsync).toHaveBeenCalledWith({
      status: "shortlisted",
      note: "Strong portfolio",
    });
  });

  it("an unpaid application cannot be moved along", () => {
    m.app = {
      ...m.app,
      status: "pending_payment",
      applicationNumber: null,
      payment: { amountPaise: 10000, status: "pending" },
    };
    renderDetail();
    expect(
      screen.queryByRole("button", { name: "Update status" }),
    ).not.toBeInTheDocument();
    screen.getByText(/hasn.t paid the form fee/);
  });
});

describe("Follow-up: call, interest, delete, filters, time", () => {
  it("Call only records the call (no dialling): a click marks it called, green; another unmarks it", async () => {
    const user = userEvent.setup();
    const { unmount } = renderScreen(<JobApplicationsList />);
    const r = screen.getByText("Asha Verma").closest("tr");
    expect(within(r).queryByRole("link", { name: /call/i })).not.toBeInTheDocument();
    expect(r.querySelector('a[href^="tel:"]')).toBeNull();
    const call = within(r).getByRole("button", { name: "Mark as called" });
    expect(call).toHaveAttribute("aria-pressed", "false");
    await user.click(call);
    expect(m.followUp.call.mutate.mock.calls[0][0]).toEqual({ id: "a1", called: true });
    unmount();

    m.list.applications = [{ ...row, called: true, calledAt: "2026-11-28T05:00:00.000Z" }];
    renderScreen(<JobApplicationsList />);
    const done = screen.getByRole("button", { name: "Called — mark as not called" });
    expect(done.className).toMatch(/bg-emerald-600/);
    await user.click(done);
    expect(m.followUp.call.mutate.mock.calls[1][0]).toEqual({ id: "a1", called: false });
  });

  it("Mark / Marked (amber) switches on each click; the Marked filter", async () => {
    const user = userEvent.setup();
    const { unmount } = renderScreen(<JobApplicationsList />);
    const r = screen.getByText("Asha Verma").closest("tr");
    await user.click(within(r).getByRole("button", { name: "Mark" }));
    expect(m.followUp.mark.mutate.mock.calls[0][0]).toEqual({ id: "a1", marked: true });
    await user.selectOptions(screen.getByRole("combobox", { name: "Marked" }), "yes");
    expect(m.listParams.marked).toBe("yes");
    unmount();

    m.list.applications = [{ ...row, marked: true, markedAt: "2026-11-28T05:00:00.000Z" }];
    renderScreen(<JobApplicationsList />);
    const on = screen.getByRole("button", { name: "Marked — unmark" });
    expect(on).toHaveAttribute("aria-pressed", "true");
    expect(on.className).toMatch(/bg-amber-500/);
    await user.click(on);
    expect(m.followUp.mark.mutate.mock.calls[1][0]).toEqual({ id: "a1", marked: false });
  });

  it("interested / not interested, and tapping the chosen one clears it", async () => {
    const user = userEvent.setup();
    m.list.applications = [{ ...row, interest: "interested" }];
    renderScreen(<JobApplicationsList />);
    const r = screen.getByText("Asha Verma").closest("tr");
    const yes = within(r).getByRole("button", { name: "Interested" });
    expect(yes).toHaveAttribute("aria-pressed", "true");
    expect(yes.className).toMatch(/bg-blue-600/);
    await user.click(within(r).getByRole("button", { name: "Not interested" }));
    expect(m.followUp.interest.mutate.mock.calls[0][0]).toEqual({ id: "a1", interest: "not_interested" });
    await user.click(yes);
    expect(m.followUp.interest.mutate.mock.calls[1][0]).toEqual({ id: "a1", interest: null });
  });

  it("filters by called and by interest", async () => {
    const user = userEvent.setup();
    renderScreen(<JobApplicationsList />);
    await user.selectOptions(screen.getByRole("combobox", { name: "Called" }), "no");
    expect(m.listParams.called).toBe("no");
    await user.selectOptions(screen.getByRole("combobox", { name: "Interest" }), "not_interested");
    expect(m.listParams.interest).toBe("not_interested");
  });

  it("only an unpaid entry has a delete button, and it asks first", async () => {
    const user = userEvent.setup();
    m.list.applications = [row, { ...row, _id: "a2", fullName: "Ravi Unpaid", paid: false, status: "pending_payment", applicationNumber: null }];
    renderScreen(<JobApplicationsList />);
    expect(within(screen.getByText("Asha Verma").closest("tr")).queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();
    await user.click(within(screen.getByText("Ravi Unpaid").closest("tr")).getByRole("button", { name: /Delete Ravi Unpaid/ }));
    expect(m.followUp.remove.mutateAsync).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(m.followUp.remove.mutateAsync.mock.calls[0][0]).toEqual({ id: "a2" });
  });

  it("shows the time along with the date", () => {
    renderScreen(<JobApplicationsList />);
    const r = screen.getByText("Asha Verma").closest("tr");
    within(r).getByText(/22 Nov 2026,? .*(am|pm|AM|PM)/);
  });
});

