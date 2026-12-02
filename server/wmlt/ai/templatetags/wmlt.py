# Web/Mobile Test for Local AI
# © 2026 Dennis Schulmeister-Zimolong <dennis@wpvs.de>
#
# This source code is licensed under the BSD 3-Clause License found in the
# LICENSE file in the root directory of this source tree.

from django                  import template
from django.utils.safestring import mark_safe

register = template.Library()

@register.simple_block_tag
def noempty(content):
    """Remove all empty lines"""
    content = content.strip()
    content = content.replace("\r\n", "\n")
    content = content.replace("\r", "\n")
    before  = None

    while before != content:
        before  = content
        content = content.replace("\n\n", "\n")

    return mark_safe(content)

@register.simple_block_tag
def condense(content):
    """Condense multiple empty lines to a single empty line"""
    content = content.strip()
    content = content.replace("\r\n", "\n")
    content = content.replace("\r", "\n")
    before  = None
    
    while before != content:
        before  = content
        content = content.replace("\n\n\n", "\n\n")
    
    return mark_safe(content)
