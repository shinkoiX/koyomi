import type {Request} from 'express';
import {isIP} from 'node:net';

const unknownClientAddress = 'unknown';

export function getRateLimitClientAddress(request: Request) {
  const socketAddress = normalizeIpAddress(request.socket.remoteAddress);

  if (!isTrustedProxyAddress(socketAddress)) {
    return socketAddress ?? unknownClientAddress;
  }

  return (
    getCloudflareClientAddress(request)
    ?? getForwardedClientAddress(request)
    ?? getRealClientAddress(request)
    ?? socketAddress
    ?? unknownClientAddress
  );
}

function getCloudflareClientAddress(request: Request) {
  return (
    normalizeIpAddress(request.header('cf-connecting-ip'))
    ?? normalizeIpAddress(request.header('true-client-ip'))
  );
}

function getForwardedClientAddress(request: Request) {
  for (const entry of request.header('x-forwarded-for')?.split(',') ?? []) {
    const address = normalizeIpAddress(entry);

    if (address) {
      return address;
    }
  }

  return null;
}

function getRealClientAddress(request: Request) {
  return normalizeIpAddress(request.header('x-real-ip'));
}

function normalizeIpAddress(value: string | undefined) {
  if (!value) {
    return null;
  }

  const trimmedValue = value.trim().replace(/^"|"$/g, '');
  const bracketedAddressMatch = /^\[([^\]]+)](?::\d+)?$/.exec(trimmedValue);
  const candidate = bracketedAddressMatch?.[1] ?? removeIpv4Port(trimmedValue);
  const mappedIpv4Match = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(candidate);
  const address = mappedIpv4Match?.[1] ?? candidate;

  return isIP(address) ? address : null;
}

function removeIpv4Port(value: string) {
  const ipv4PortMatch = /^(\d+\.\d+\.\d+\.\d+):\d+$/.exec(value);
  return ipv4PortMatch?.[1] ?? value;
}

function isTrustedProxyAddress(address: string | null) {
  if (!address) {
    return false;
  }

  return isTrustedIpv4ProxyAddress(address) || isTrustedIpv6ProxyAddress(address);
}

function isTrustedIpv4ProxyAddress(address: string) {
  const parts = address.split('.').map(Number);

  if (parts.length !== 4 || parts.some((part) => Number.isNaN(part))) {
    return false;
  }

  const [first = 0, second = 0] = parts;

  return (
    first === 10
    || first === 127
    || (first === 169 && second === 254)
    || (first === 172 && second >= 16 && second <= 31)
    || (first === 192 && second === 168)
  );
}

function isTrustedIpv6ProxyAddress(address: string) {
  const normalizedAddress = address.toLowerCase();
  const firstSegment = Number.parseInt(normalizedAddress.split(':')[0] ?? '', 16);

  return (
    normalizedAddress === '::1'
    || (firstSegment >= 0xfc00 && firstSegment <= 0xfdff)
    || (firstSegment >= 0xfe80 && firstSegment <= 0xfebf)
  );
}
