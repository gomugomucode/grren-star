import { deaData } from "@/data/dea";

export default function DeaSpecsTable() {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-50 border-b border-slate-200">
          <tr>
            <th
              scope="col"
              className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Specification
            </th>
            <th
              scope="col"
              className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Value
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {deaData.specifications.map((spec) => (
            <tr key={spec.label} className="hover:bg-slate-50/60 transition-colors">
              <th scope="row" className="px-5 py-3 text-sm font-semibold text-slate-900">
                {spec.label}
              </th>
              <td className="px-5 py-3 text-sm text-slate-600">{spec.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
