import { RouterProvider } from "react-router-dom";
import { router } from "./app/router";
import { AuthProvider } from "./features/auth/useAuth";
import { LicenseProvider } from "./features/license/useLicense";
import { LicenseGate } from "./features/license/LicenseGate";

export default function App() {
  return (
    <AuthProvider>
      <LicenseProvider>
        <LicenseGate>
          <RouterProvider router={router} />
        </LicenseGate>
      </LicenseProvider>
    </AuthProvider>
  );
}
