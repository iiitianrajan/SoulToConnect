import { Navigate, useParams } from 'react-router-dom';

// Compatibility route for links created before the database-backed service
// catalog was introduced. ObjectId links retain their destination; old demo
// slugs return to the live catalog instead of rendering fabricated content.
export default function ServiceDetail() {
  const { id } = useParams();
  const isObjectId = /^[a-f\d]{24}$/i.test(id || '');
  return <Navigate replace to={isObjectId ? `/catalog/services/${id}` : '/services'} />;
}
