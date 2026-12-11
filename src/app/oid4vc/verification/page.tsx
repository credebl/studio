import PageContainer from '@/components/layout/page-container'
import React from 'react'
import VerificationLifecycle from '@/features/oid4vp/components/VerificationLifecycle'

const page = (): React.JSX.Element => (
  <PageContainer>
    <VerificationLifecycle />
  </PageContainer>
)

export default page
