import { NextResponse } from 'next/server';
import { getCountries } from '@/modules/countries/country.service';
import { handleError } from '@/lib/errors';

export async function GET() {
  try {
    const countries = await getCountries();
    return NextResponse.json({ success: true, data: countries });
  } catch (error) {
    return handleError(error);
  }
}
