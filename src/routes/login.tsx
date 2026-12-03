import { createFileRoute, Navigate } from "@tanstack/react-router";
import { z } from "zod";

const searchSchema = z.object({ redirect: z.string().optional() });

export const Route = createFileRoute("/login")({
  validateSearch: searchSchema,
  component: LoginRedirect,
});

function LoginRedirect() {
  const { redirect } = Route.useSearch();
  return <Navigate to="/auth/$role" params={{ role: "customer" }} search={{ redirect }} replace />;
}
