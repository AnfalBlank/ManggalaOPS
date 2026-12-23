import { PageWrapper } from "@/components/layout/page-wrapper";
import { PageHeader } from "@/components/layout/page-header";
import { RoleGuard } from "@/components/auth/guard";
import { CalculatorPnL } from "@/components/calculator/calculator-pnl";

export default function CalculatorPage() {
  return (
    <PageWrapper>
      <RoleGuard allow={["admin", "finance", "sales", "project_manager"]}>
        <PageHeader title="Kalkulator untung" description={<>Hitung perkiraan untung dan PPN sebelum bikin penawaran.</>} />
        
        <CalculatorPnL />
      </RoleGuard>
    </PageWrapper>
  );
}
