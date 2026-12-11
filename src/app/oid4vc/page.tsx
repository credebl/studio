import { redirect } from 'next/navigation'

// /oid4vc has no page of its own; breadcrumbs or typed URLs land on issuance.
export default function Oid4vcPage(): never {
  redirect('/oid4vc/issuers')
}
