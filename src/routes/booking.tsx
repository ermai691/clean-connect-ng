import { createFileRoute, Navigate } from "@tanstack/react-router";
import { z } from "zod";

const searchSchema = z.object({ service: z.string().optional() });

export const Route = createFileRoute("/booking")({
  validateSearch: searchSchema,
  component: BookingRedirect,
});

function BookingRedirect() {
  const { service } = Route.useSearch();
  return <Navigate to="/customer/book" search={{ service }} replace />;
}
