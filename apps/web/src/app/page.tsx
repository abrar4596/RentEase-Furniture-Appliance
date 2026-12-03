import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui';
import { Clock, PackageSearch, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { formatINR } from '@rentease/shared';
import { HomePincodeSearchForm } from '../components/home/HomePincodeSearchForm';
import { ProductCard } from '../components/catalog/ProductCard';
import { fetchCatalogWithStatus } from '../lib/api';

export default async function HomePage() {
  const { catalog, error } = await fetchCatalogWithStatus('limit=6');

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-12">
      {/* Hero Section */}
      <section className="text-center space-y-4 max-w-3xl mx-auto pt-4">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
          <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
          Hyperlocal Rentals in Tier-2/Tier-3 Cities
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
          Furnish your room in <span className="text-brand-600">24–48 hours</span>.
        </h1>
        <p className="text-base text-gray-600 sm:text-lg">
          Connecting you with trusted local dealers in Jaipur, Indore, Lucknow, and beyond. Flexible
          1, 3, 6, or 12-month tenures with verified ₹0-deposit options.
        </p>

        <HomePincodeSearchForm />
      </section>

      {/* Value Proposition Highlights */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="hover:shadow-md transition-shadow border-emerald-100">
          <CardHeader className="pb-3">
            <Clock className="h-6 w-6 text-brand-600 mb-1" />
            <CardTitle>24–48h Delivery</CardTitle>
            <CardDescription>
              Local dealer inventory means same-city doorstep delivery and professional setup.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="hover:shadow-md transition-shadow border-amber-100">
          <CardHeader className="pb-2">
            <ShieldCheck className="h-6 w-6 text-accent-500 mb-1" />
            <CardTitle>₹0 Deposit Deals</CardTitle>
            <CardDescription>Verified zero-deposit offers on high-demand items.</CardDescription>
          </CardHeader>
          <CardContent>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              Starts at {formatINR(49900)}/mo
            </span>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow border-blue-100">
          <CardHeader className="pb-3">
            <Sparkles className="h-6 w-6 text-blue-600 mb-1" />
            <CardTitle>Flexible Tenures</CardTitle>
            <CardDescription>
              Choose 1, 3, 6, or 12-month plans with transparent dynamic tenure pricing.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="hover:shadow-md transition-shadow border-purple-100">
          <CardHeader className="pb-3">
            <Wrench className="h-6 w-6 text-purple-600 mb-1" />
            <CardTitle>Free Maintenance</CardTitle>
            <CardDescription>
              Prompt doorstep repairs with an SLA target under 48 hours for total peace of mind.
            </CardDescription>
          </CardHeader>
        </Card>
      </section>

      <section aria-labelledby="featured-rentals-heading" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="featured-rentals-heading" className="text-2xl font-bold text-gray-900">
              Featured rentals
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Browse available furniture and appliances from local vendors.
            </p>
          </div>
          <Link
            href="/catalog"
            className="text-sm font-semibold text-brand-700 hover:text-brand-800"
          >
            Browse all rentals
          </Link>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-6 text-sm text-amber-900"
          >
            {error}
          </div>
        ) : catalog.products.length === 0 ? (
          <div
            role="status"
            className="rounded-xl border border-dashed border-gray-300 py-12 text-center"
          >
            <PackageSearch className="mx-auto h-10 w-10 text-gray-400" />
            <h3 className="mt-3 font-semibold text-gray-900">No rentals available yet</h3>
            <p className="mt-1 text-sm text-gray-600">
              New local inventory will appear here as soon as it is listed.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
