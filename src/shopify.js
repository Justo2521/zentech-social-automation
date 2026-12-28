import { config } from "../config.js";
import { fetchClientCredentialsToken } from "./auth/token.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class ShopifyService {
  constructor() {
    this.delayMs = config.app.requestDelayMs || 600;
    this.cachedToken = config.shopify.accessToken || "";
    this.tokenExpiresAt = 0;
  }

  async getAccessToken() {
    if (this.cachedToken && Date.now() < this.tokenExpiresAt) {
      return this.cachedToken;
    }

    if (config.shopify.accessToken) {
      this.cachedToken = config.shopify.accessToken;
      return this.cachedToken;
    }

    const result = await fetchClientCredentialsToken();
    this.cachedToken = result.access_token;
    this.tokenExpiresAt = Date.now() + (result.expires_in - 60) * 1000;
    return this.cachedToken;
  }

  async throttledGraphql(query, variables = {}, retries = 3) {
    const accessToken = await this.getAccessToken();
    for (let attempt = 1; attempt <= retries; attempt++) {
      await sleep(this.delayMs * attempt);
      try {
        const response = await fetch(
          `https://${config.shopify.store}/admin/api/${config.shopify.apiVersion}/graphql.json`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Shopify-Access-Token": accessToken
            },
            body: JSON.stringify({ query, variables })
          }
        );

        const text = await response.text();
        let json;
        try {
          json = JSON.parse(text);
        } catch {
          if (attempt === retries) {
            throw new Error(`Shopify non-JSON response (${response.status}): ${text.slice(0, 200)}`);
          }
          await sleep(1500 * attempt);
          continue;
        }

        if (!response.ok || json.errors) {
          if (attempt < retries && (response.status >= 500 || json.errors?.some?.((e) => e.message?.includes("Throttled")))) {
            await sleep(2000 * attempt);
            continue;
          }
          throw new Error(`Shopify GraphQL error: ${JSON.stringify(json.errors || json)}`);
        }
        return json.data;
      } catch (err) {
        if (attempt === retries) throw err;
        await sleep(1500 * attempt);
      }
    }
  }

  async fetchProducts(limit = 20) {
    const query = `
      query FetchProducts($first: Int!) {
        products(first: $first) {
          edges {
            node {
              id
              title
              handle
              descriptionHtml
              seo {
                title
                description
              }
              images(first: 10) {
                edges {
                  node {
                    id
                    altText
                    url
                  }
                }
              }
            }
          }
        }
      }
    `;
    const data = await this.throttledGraphql(query, { first: limit });
    return data.products.edges.map((edge) => edge.node);
  }

  buildOAuthInstallUrl({ state = "zentech-seo-oauth" } = {}) {
    const params = new URLSearchParams({
      client_id: config.shopify.clientId,
      scope: config.shopify.scopes,
      redirect_uri: config.shopify.redirectUri,
      state
    });
    return `https://${config.shopify.store}/admin/oauth/authorize?${params.toString()}`;
  }

  async exchangeOAuthCodeForToken(code) {
    const response = await fetch(`https://${config.shopify.store}/admin/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: config.shopify.clientId,
        client_secret: config.shopify.clientSecret,
        code
      })
    });

    const json = await response.json();
    if (!response.ok || !json.access_token) {
      throw new Error(`OAuth token exchange failed: ${JSON.stringify(json)}`);
    }
    return json;
  }

  async getProductById(productId) {
    const query = `
      query GetProduct($id: ID!) {
        product(id: $id) {
          id
          title
          handle
          vendor
          descriptionHtml
          productType
          tags
          seo {
            title
            description
          }
          media(first: 20) {
            nodes {
              id
              alt
              mediaContentType
              ... on MediaImage {
                image {
                  url
                }
              }
            }
          }
          variants(first: 1) {
            nodes {
              id
              price
              sku
            }
          }
        }
      }
    `;
    const data = await this.throttledGraphql(query, { id: productId });
    return data.product;
  }

  async updateProductListing(productId, payload) {
    const mutation = `
      mutation ProductUpdate($product: ProductUpdateInput!) {
        productUpdate(product: $product) {
          product {
            id
            title
            handle
            descriptionHtml
            productType
            tags
            seo {
              title
              description
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variables = {
      product: {
        id: productId,
        title: payload.title,
        handle: payload.handle,
        descriptionHtml: payload.optimized_body,
        productType: payload.product_type,
        tags: payload.tags,
        seo: {
          title: payload.seo_title,
          description: payload.meta_description
        }
      }
    };

    const data = await this.throttledGraphql(mutation, variables);
    const errors = data.productUpdate.userErrors;
    if (errors?.length) {
      throw new Error(`Shopify userErrors: ${JSON.stringify(errors)}`);
    }
    return data.productUpdate.product;
  }

  async replaceProductMedia(productId, images) {
    const product = await this.getProductById(productId);
    const existingIds = product.media?.nodes?.map((node) => node.id) || [];

    if (existingIds.length) {
      const deleteMutation = `
        mutation ProductDeleteMedia($productId: ID!, $mediaIds: [ID!]!) {
          productDeleteMedia(productId: $productId, mediaIds: $mediaIds) {
            deletedMediaIds
            mediaUserErrors {
              field
              message
            }
          }
        }
      `;
      await this.throttledGraphql(deleteMutation, {
        productId,
        mediaIds: existingIds
      });
    }

    if (!images?.length) return [];

    const createMutation = `
      mutation ProductCreateMedia($productId: ID!, $media: [CreateMediaInput!]!) {
        productCreateMedia(productId: $productId, media: $media) {
          media {
            ... on MediaImage {
              id
              alt
              image {
                url
              }
            }
          }
          mediaUserErrors {
            field
            message
          }
        }
      }
    `;

    const createData = await this.throttledGraphql(createMutation, {
      productId,
      media: images.map((image) => ({
        originalSource: image.url,
        alt: image.alt,
        mediaContentType: "IMAGE"
      }))
    });

    const createErrors = createData.productCreateMedia.mediaUserErrors;
    if (createErrors?.length) {
      throw new Error(`Shopify media create errors: ${JSON.stringify(createErrors)}`);
    }

    return createData.productCreateMedia.media;
  }

  async getProductMedia(productId) {
    const query = `
      query GetProductMedia($id: ID!) {
        product(id: $id) {
          media(first: 20) {
            nodes {
              id
              alt
              mediaContentType
              ... on MediaImage {
                image {
                  url
                }
              }
            }
          }
        }
      }
    `;
    const data = await this.throttledGraphql(query, { id: productId });
    return data.product?.media?.nodes || [];
  }

  async updateProductMediaAlt(productId, updates) {
    if (!updates?.length) return [];

    const mutation = `
      mutation ProductUpdateMedia($productId: ID!, $media: [UpdateMediaInput!]!) {
        productUpdateMedia(productId: $productId, media: $media) {
          media {
            ... on MediaImage {
              id
              alt
            }
          }
          mediaUserErrors {
            field
            message
          }
        }
      }
    `;

    const data = await this.throttledGraphql(mutation, {
      productId,
      media: updates.map(({ id, alt }) => ({ id, alt }))
    });

    const errors = data.productUpdateMedia.mediaUserErrors;
    if (errors?.length) {
      throw new Error(`Shopify media update errors: ${JSON.stringify(errors)}`);
    }

    return data.productUpdateMedia.media;
  }

  async getVariantDetails(variantId) {
    const query = `
      query GetVariant($id: ID!) {
        productVariant(id: $id) {
          id
          price
          sku
          taxable
          inventoryItem {
            id
            tracked
          }
        }
      }
    `;
    const data = await this.throttledGraphql(query, { id: variantId });
    return data.productVariant;
  }

  async fixSingleVariant(productId, { price, sku, quantity = 20, taxable = false }) {
    const product = await this.getProductById(productId);
    const variant = product.variants?.nodes?.[0];
    if (!variant?.id) {
      throw new Error("No variant found to update.");
    }

    const details = await this.getVariantDetails(variant.id);

    const updateMutation = `
      mutation ProductVariantsBulkUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          productVariants {
            id
            price
            sku
            taxable
            inventoryQuantity
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const updateData = await this.throttledGraphql(updateMutation, {
      productId,
      variants: [
        {
          id: variant.id,
          price: String(price),
          taxable,
          inventoryPolicy: "CONTINUE",
          inventoryItem: {
            sku,
            tracked: true
          }
        }
      ]
    });

    const errors = updateData.productVariantsBulkUpdate.userErrors;
    if (errors?.length) {
      throw new Error(`Variant update failed: ${JSON.stringify(errors)}`);
    }

    try {
      const locationId = await this.getPrimaryLocationId();
      const activateMutation = `
        mutation InventoryActivate($inventoryItemId: ID!, $locationId: ID!, $available: Int) {
          inventoryActivate(inventoryItemId: $inventoryItemId, locationId: $locationId, available: $available) {
            userErrors { field message }
          }
        }
      `;
      await this.throttledGraphql(activateMutation, {
        inventoryItemId: details.inventoryItem.id,
        locationId,
        available: quantity
      });
    } catch (error) {
      console.warn(`Inventory not updated automatically: ${error.message}`);
    }

    return updateData.productVariantsBulkUpdate.productVariants[0];
  }

  async getLocations() {
    const query = `
      query {
        locations(first: 10) {
          nodes { id name isActive }
        }
      }
    `;
    const data = await this.throttledGraphql(query);
    return data.locations.nodes.filter((location) => location.isActive !== false);
  }

  async getPrimaryLocationId() {
    if (process.env.SHOPIFY_LOCATION_ID) {
      return process.env.SHOPIFY_LOCATION_ID;
    }
    const locations = await this.getLocations();
    if (!locations.length) {
      throw new Error(
        "No Shopify location found. Add read_locations scope and reinstall the app."
      );
    }
    return locations[0].id;
  }

  async getPublications() {
    const query = `
      query {
        publications(first: 25) {
          nodes { id name }
        }
      }
    `;
    const data = await this.throttledGraphql(query);
    return data.publications.nodes;
  }

  async publishToChannels(productId, { excludeNames = [] } = {}) {
    const publications = await this.getPublications();
    if (!publications.length) {
      throw new Error(
        "No publications found. Add read_publications and write_publications scopes, then reinstall the app."
      );
    }

    const shouldExclude = (name) =>
      excludeNames.some((excluded) =>
        name.toLowerCase().includes(String(excluded).toLowerCase())
      );

    const toPublish = publications.filter(
      (publication) => !shouldExclude(publication.name)
    );

    if (!toPublish.length) {
      return { publishedTo: [], skipped: publications.map((p) => p.name) };
    }

    const mutation = `
      mutation PublishProduct($id: ID!, $input: [PublicationInput!]!) {
        publishablePublish(id: $id, input: $input) {
          publishable {
            availablePublicationsCount { count }
            resourcePublicationsCount { count }
          }
          userErrors { field message }
        }
      }
    `;

    const data = await this.throttledGraphql(mutation, {
      id: productId,
      input: toPublish.map((publication) => ({ publicationId: publication.id }))
    });

    const errors = data.publishablePublish.userErrors;
    if (errors?.length) {
      throw new Error(`Publish failed: ${JSON.stringify(errors)}`);
    }

    return {
      publishedTo: toPublish.map((publication) => publication.name),
      skipped: publications
        .filter((publication) => shouldExclude(publication.name))
        .map((publication) => publication.name),
      ...data.publishablePublish.publishable
    };
  }

  async publishToAllChannels(productId) {
    return this.publishToChannels(productId);
  }

  async unpublishFromChannels(productId, { matchNames = [] } = {}) {
    const publications = await this.getPublications();
    const toUnpublish = publications.filter((publication) =>
      matchNames.some((name) =>
        publication.name.toLowerCase().includes(String(name).toLowerCase())
      )
    );

    if (!toUnpublish.length) {
      return { unpublishedFrom: [] };
    }

    const mutation = `
      mutation UnpublishProduct($id: ID!, $input: [PublicationInput!]!) {
        publishableUnpublish(id: $id, input: $input) {
          publishable {
            resourcePublicationsCount { count }
          }
          userErrors { field message }
        }
      }
    `;

    const data = await this.throttledGraphql(mutation, {
      id: productId,
      input: toUnpublish.map((publication) => ({ publicationId: publication.id }))
    });

    const errors = data.publishableUnpublish.userErrors;
    if (errors?.length) {
      throw new Error(`Unpublish failed: ${JSON.stringify(errors)}`);
    }

    return {
      unpublishedFrom: toUnpublish.map((publication) => publication.name)
    };
  }

  async setInventoryQuantity(variantId, quantity = 20) {
    const details = await this.getVariantDetails(variantId);
    const locationId = await this.getPrimaryLocationId();

    const activateMutation = `
      mutation InventoryActivate($inventoryItemId: ID!, $locationId: ID!, $available: Int) {
        inventoryActivate(
          inventoryItemId: $inventoryItemId
          locationId: $locationId
          available: $available
        ) {
          inventoryLevel {
            id
            quantities(names: ["available"]) {
              name
              quantity
            }
          }
          userErrors { field message }
        }
      }
    `;

    const activateData = await this.throttledGraphql(activateMutation, {
      inventoryItemId: details.inventoryItem.id,
      locationId,
      available: quantity
    });

    const activateErrors = activateData.inventoryActivate.userErrors;
    const alreadyActive = activateErrors?.some((error) =>
      String(error.message).includes("already active")
    );

    if (!activateErrors?.length) {
      return activateData.inventoryActivate.inventoryLevel;
    }

    if (!alreadyActive) {
      throw new Error(`Inventory update failed: ${JSON.stringify(activateErrors)}`);
    }

    const setMutation = `
      mutation InventorySet($input: InventorySetQuantitiesInput!) {
        inventorySetQuantities(input: $input) {
          inventoryAdjustmentGroup {
            reason
            changes { name quantityAfterChange }
          }
          userErrors { field message }
        }
      }
    `;

    const setData = await this.throttledGraphql(setMutation, {
      input: {
        name: "available",
        reason: "correction",
        ignoreCompareQuantity: true,
        quantities: [
          {
            inventoryItemId: details.inventoryItem.id,
            locationId,
            quantity
          }
        ]
      }
    });

    const setErrors = setData.inventorySetQuantities.userErrors;
    if (setErrors?.length) {
      throw new Error(`Inventory set failed: ${JSON.stringify(setErrors)}`);
    }

    return setData.inventorySetQuantities.inventoryAdjustmentGroup;
  }

  async deleteProduct(productId) {
    const mutation = `
      mutation DeleteProduct($input: ProductDeleteInput!) {
        productDelete(input: $input) {
          deletedProductId
          userErrors { field message }
        }
      }
    `;

    const data = await this.throttledGraphql(mutation, {
      input: { id: productId }
    });

    const errors = data.productDelete.userErrors;
    if (errors?.length) {
      throw new Error(`Product delete failed: ${JSON.stringify(errors)}`);
    }

    return data.productDelete.deletedProductId;
  }

  async finishProductSetup(productId, { price, sku, quantity = 20, taxable = false, excludePublications = [] } = {}) {
    const variant = await this.fixSingleVariant(productId, {
      price,
      sku,
      quantity,
      taxable
    });

    const setup = { variant, published: null, inventory: null, warnings: [] };

    try {
      setup.published = await this.publishToChannels(productId, {
        excludeNames: excludePublications
      });
    } catch (error) {
      setup.warnings.push(`Sales channels: ${error.message}`);
    }

    try {
      setup.inventory = await this.setInventoryQuantity(variant.id, quantity);
    } catch (error) {
      setup.warnings.push(`Inventory: ${error.message}`);
    }

    return setup;
  }

  async enrichProduct(productId, productData) {
    const { generateRichProductListing } = await import("./gemini.js");
    const { getQualityProductImages } = await import("./images/qualityImages.js");

    const seo = await generateRichProductListing(productData);
    const imageAssets = await getQualityProductImages(productData.modelNumber);

    const images = imageAssets.map((asset, index) => ({
      url: asset.url,
      filename: asset.filename,
      alt: seo.image_alt_texts[index] || `${productData.title} image ${index + 1}`
    }));

    const updated = await this.updateProductListing(productId, {
      title: productData.title,
      ...seo
    });

    const variant = await this.fixSingleVariant(productId, {
      price: productData.retailPrice || productData.price,
      sku: productData.modelNumber || productData.sku,
      quantity: 20,
      taxable: false
    });

    const media = await this.replaceProductMedia(productId, images);

    return {
      product: updated,
      variant,
      seo,
      images: media,
      imageUrls: images.map((image) => image.url)
    };
  }

  async updateProductSeo(productId, payload) {
    const mutation = `
      mutation ProductUpdate($product: ProductUpdateInput!) {
        productUpdate(product: $product) {
          product {
            id
            title
            seo {
              title
              description
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variables = {
      product: {
        id: productId,
        descriptionHtml: payload.optimized_body,
        seo: {
          title: payload.seo_title,
          description: payload.meta_description
        }
      }
    };

    const data = await this.throttledGraphql(mutation, variables);
    const errors = data.productUpdate.userErrors;
    if (errors?.length) {
      throw new Error(`Shopify userErrors: ${JSON.stringify(errors)}`);
    }
    return data.productUpdate.product;
  }

  async createProduct({ title, vendor, descriptionHtml, price, sku, modelNumber }) {
    const createMutation = `
      mutation ProductCreate($product: ProductCreateInput!) {
        productCreate(product: $product) {
          product {
            id
            title
            handle
            vendor
            variants(first: 1) {
              nodes {
                id
              }
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const createData = await this.throttledGraphql(createMutation, {
      product: {
        title,
        vendor,
        descriptionHtml: descriptionHtml || `<p>${title}</p>`,
        status: "ACTIVE",
        tags: modelNumber ? [`model:${modelNumber}`] : []
      }
    });

    const createErrors = createData.productCreate.userErrors;
    if (createErrors?.length) {
      throw new Error(`Shopify userErrors: ${JSON.stringify(createErrors)}`);
    }

    const product = createData.productCreate.product;
    const variantId = product.variants.nodes[0]?.id;
    if (!variantId) {
      throw new Error("Product created but no default variant was returned.");
    }

    const updateMutation = `
      mutation ProductVariantsBulkUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          productVariants {
            id
            price
            sku
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const updateData = await this.throttledGraphql(updateMutation, {
      productId: product.id,
      variants: [
        {
          id: variantId,
          price: String(price),
          inventoryPolicy: "CONTINUE",
          inventoryItem: sku || modelNumber ? { sku: sku || modelNumber, tracked: true } : undefined
        }
      ]
    });

    const updateErrors = updateData.productVariantsBulkUpdate.userErrors;
    if (updateErrors?.length) {
      throw new Error(`Shopify userErrors: ${JSON.stringify(updateErrors)}`);
    }

    return {
      ...product,
      variants: {
        nodes: updateData.productVariantsBulkUpdate.productVariants
      }
    };
  }
}

export const shopifyService = new ShopifyService();
