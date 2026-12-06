import * as z from "zod";

export const SignupSchema = z.object({
  email: z.email({ error: "Enter a valid email." }).trim(),
  password: z.string().min(8, { error: "At least 8 characters." }),
});

export const LoginSchema = z.object({
  email: z.email({ error: "Enter a valid email." }).trim(),
  password: z.string().min(1, { error: "Password is required." }),
});

export const ChangePasswordSchema = z
  .object({
    password: z.string().min(8, { error: "At least 8 characters." }),
    confirmPassword: z.string().min(1, { error: "Re-enter the new password." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "Passwords don't match.",
    path: ["confirmPassword"],
  });

export const CreateOrgSchema = z.object({
  name: z.string().trim().min(2, { error: "At least 2 characters." }),
});

export const InviteSchema = z.object({
  email: z.email({ error: "Enter a valid email." }).trim(),
  role: z.enum(["admin", "staff"], { error: "Choose a role." }),
});

export const ExchangeSchema = z
  .object({
    name: z.string().trim().min(2, { error: "At least 2 characters." }),
    location: z.string().trim().optional(),
    country: z.string().trim().optional(),
    start_date: z.string().min(1, { error: "Start date is required." }),
    end_date: z.string().min(1, { error: "End date is required." }),
  })
  .refine((data) => data.end_date >= data.start_date, {
    error: "End date must be on or after the start date.",
    path: ["end_date"],
  });

export const ParticipantSchema = z.object({
  full_name: z.string().trim().min(2, { error: "At least 2 characters." }),
  country: z.string().trim().optional(),
  email: z.union([z.email({ error: "Enter a valid email." }), z.literal("")]).optional(),
  phone: z.string().trim().optional(),
  role: z.enum(["participant", "group_leader", "staff_observer"]),
  arrival_at: z.string().optional(),
  departure_at: z.string().optional(),
  notes: z.string().trim().optional(),
});

export const RoomSchema = z.object({
  name: z.string().trim().min(1, { error: "Room name is required." }),
  floor_label: z.string().trim().optional(),
  capacity: z
    .string()
    .optional()
    .refine((v) => !v || (/^\d+$/.test(v) && Number(v) > 0), {
      error: "Capacity must be a positive number.",
    }),
  notes: z.string().trim().optional(),
});

export const ActivitySchema = z
  .object({
    title: z.string().trim().min(1, { error: "Title is required." }),
    description: z.string().trim().optional(),
    location: z.string().trim().optional(),
    start_time: z.string().min(1, { error: "Start time is required." }),
    end_time: z.string().optional(),
  })
  .refine((data) => !data.end_time || data.end_time > data.start_time, {
    error: "End time must be after the start time.",
    path: ["end_time"],
  });

export type FormState =
  | {
      errors?: Record<string, string[]>;
      message?: string;
      ok?: boolean;
      // Echoed back on failure so the form can repopulate itself — React
      // resets uncontrolled form fields after any action submission,
      // success or failure, so without this a validation error wipes
      // everything the user typed.
      values?: Record<string, string>;
    }
  | undefined;
